import { Injectable, UnauthorizedException } from '@nestjs/common';
import { DataSource, type EntityManager, In, IsNull } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import { newId } from '../utils/helpers.js';
import {
  Address,
  Coupon,
  CouponUsage,
  MenuItem,
  Order,
  OrderLine,
  Payment,
  Review,
  User,
} from '../models/index.js';
import { toMenuItemView } from '../mappers/menu.mapper.js';
import { PaymentGateway } from './payment.gateway.js';
import { pickupAddress, SettingsService } from './settings.service.js';
import { toAddressView } from '../mappers/user.mapper.js';
import type { PayDto, QuoteDto, ReviewDto } from '../dtos/order.dto.js';
import {
  actorOf,
  OrderLifecycle,
  quantities,
  SYSTEM,
  type Tx,
} from './order-lifecycle.service.js';
import { isExpired, ORDER_TTL_MS } from '../rules/order-state.rules.js';
import { toOrderView } from '../mappers/order.mapper.js';
import { loadDetails } from './order-details.js';
import {
  couponDiscount,
  normalizeCode,
  quote,
  unitPrice,
} from '../rules/pricing.rules.js';
import { validateReview } from '../rules/review.rules.js';
import type { AddressView } from '../types/contract.js';

class PaymentDeclined extends Error {}

// Operações do cliente sobre os próprios pedidos.
@Injectable()
export class OrdersService {
  constructor(
    private readonly db: DataSource,
    private readonly lifecycle: OrderLifecycle,
    private readonly settings: SettingsService,
    private readonly gateway: PaymentGateway,
  ) {}

  async quote(user: User, dto: QuoteDto) {
    return (await this.price(this.db.manager, user, dto)).quote;
  }

  async create(user: User, dto: QuoteDto) {
    return this.lifecycle.run(async (tx) => {
      // Trava o usuário: impede criar pedido enquanto a conta está sendo excluída.
      const customer = await tx.m.findOne(User, {
        where: { id: user.id, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!customer) throw new UnauthorizedException('Não autenticado.');

      // Fora do horário o pedido não pode ser criado (o cardápio continua visível).
      const store = await this.settings.openState(tx.m);
      if (!store.open)
        throw new RuleError(409, `Loja fechada. ${store.next ?? ''}`.trim());

      const {
        quote: totals,
        items,
        address,
      } = await this.price(tx.m, customer, dto);
      const now = new Date();
      const order = await tx.m.save(
        tx.m.create(Order, {
          ...totals,
          couponCode: totals.couponCode ?? null,
          id: newId(),
          customerId: customer.id,
          customerName: customer.name.split(' ')[0],
          status: 'AGUARDANDO_PAGAMENTO',
          paymentStatus: 'PENDENTE',
          address,
          expiresAt: new Date(now.getTime() + ORDER_TTL_MS),
          statusChangedAt: now,
          createdAt: now,
        }),
      );
      // Snapshot: mudanças futuras no cardápio não alteram este pedido.
      await tx.m.insert(
        OrderLine,
        dto.lines.map((l) => {
          const item = items.find((i) => i.id === l.itemId)!;
          return {
            orderId: order.id,
            itemId: item.id,
            itemName: item.name,
            imageUrl: item.imageUrl ?? null,
            quantity: l.quantity,
            unitPriceCents: unitPrice(item, l),
            choiceIds: l.choiceIds,
            addonIds: l.addonIds,
            choices: item.optionGroups
              .flatMap((g) => g.choices)
              .filter((c) => l.choiceIds.includes(c.id))
              .map((c) => c.name),
            addons: item.addons
              .filter((a) => l.addonIds.includes(a.id))
              .map((a) => a.name),
            removedIngredients: l.removedIngredients,
            note: l.note?.trim() || null,
          };
        }),
      );
      await this.lifecycle.record(tx, order, null, actorOf(customer));
      return this.view(tx.m, order);
    });
  }

  // Estoque e cupom são consumidos aqui, de forma atômica (RF2, RF8).
  async pay(user: User, id: string, dto: PayDto) {
    const outcome = await this.lifecycle.run(async (tx) => {
      const order = await this.lifecycle.lock(tx.m, id, {
        customerId: user.id,
      });
      if (isExpired(order)) {
        await this.lifecycle.cancel(tx, order, SYSTEM);
        return {
          failure: new RuleError(409, 'Este pedido não aceita mais pagamento.'),
        };
      }
      if (order.status !== 'AGUARDANDO_PAGAMENTO')
        throw new RuleError(409, 'Este pedido não aceita mais pagamento.');

      try {
        // Savepoint: se o gateway recusar, a reserva de estoque e cupom é desfeita,
        // mas a tentativa recusada continua registrada.
        await tx.m.transaction(async (m) => {
          await this.reserveStock(m, order);
          await this.consumeCoupon(m, order);
          const charge = await this.gateway.charge({
            amountCents: order.totalCents,
            method: dto.method,
            cardLast4: dto.cardLast4,
          });
          if (!charge.approved) throw new PaymentDeclined(charge.reference);
          await this.registerPayment(
            m,
            order,
            dto,
            'APROVADO',
            charge.reference,
          );
        });
      } catch (error) {
        if (!(error instanceof PaymentDeclined)) throw error;
        await this.registerPayment(tx.m, order, dto, 'RECUSADO', error.message);
        order.paymentStatus = 'RECUSADO';
        await tx.m.save(order);
        return {
          failure: new RuleError(402, 'Pagamento recusado. Tente novamente.'),
        };
      }
      await this.lifecycle.transition(tx, order, 'PAGO', SYSTEM, {
        paymentStatus: 'APROVADO',
        expiresAt: null,
        paidAt: new Date(),
      });
      return { view: await this.view(tx.m, order) };
    });
    if (outcome.failure) throw outcome.failure; // fora da transação: o que foi registrado permanece
    return outcome.view;
  }

  async cancel(user: User, id: string) {
    return this.lifecycle.run(async (tx: Tx) => {
      const order = await this.lifecycle.lock(tx.m, id, {
        customerId: user.id,
      });
      if (order.status !== 'AGUARDANDO_PAGAMENTO' && order.status !== 'PAGO')
        throw new RuleError(
          409,
          'O preparo já começou; não é possível cancelar.',
        );
      await this.lifecycle.cancel(tx, order, actorOf(user));
      return this.view(tx.m, order);
    });
  }

  async review(user: User, id: string, dto: ReviewDto) {
    return this.db.transaction(async (m) => {
      const order = await this.lifecycle.lock(m, id, { customerId: user.id });
      const reviews = await m.findBy(Review, { orderId: id });
      const problem = validateReview(
        { status: order.status, courierName: order.courierName, reviews },
        dto,
      );
      if (problem) throw new RuleError(problem.status, problem.message);
      await m.insert(Review, {
        orderId: id,
        target: dto.target as 'ORDER' | 'COURIER',
        rating: dto.rating as number,
        comment: (dto.comment as string | undefined)?.trim() || null,
        createdAt: new Date(),
      });
      return this.view(m, order);
    });
  }

  async list(user: User) {
    await this.lifecycle.expireDue();
    const orders = await this.db
      .getRepository(Order)
      .find({ where: { customerId: user.id }, order: { createdAt: 'DESC' } });
    return (await loadDetails(this.db.manager, orders)).map(toOrderView);
  }

  async get(user: User, id: string) {
    await this.lifecycle.expireDue();
    // Pedido de outro cliente responde 404: não revela que existe.
    const order = await this.db
      .getRepository(Order)
      .findOneBy({ id, customerId: user.id });
    if (!order) throw new RuleError(404, 'Pedido não encontrado.');
    return this.view(this.db.manager, order);
  }

  private async view(m: EntityManager, order: Order) {
    const [details] = await loadDetails(m, [order]);
    return toOrderView(details);
  }

  // Monta o catálogo a partir do banco e calcula o total no servidor.
  private async price(m: EntityManager, user: User, dto: QuoteDto) {
    // Retirada: o "endereço" do pedido é o da loja. Entrega: precisa ser um endereço do próprio cliente.
    const fulfillment = dto.fulfillment ?? 'ENTREGA';
    let address: AddressView;
    if (fulfillment === 'RETIRADA') {
      address = pickupAddress(await this.settings.pickup(m));
    } else {
      // Sem o id, o findOneBy ignoraria o filtro e devolveria um endereço qualquer do usuário.
      const found = dto.addressId
        ? await m.findOneBy(Address, { id: dto.addressId, userId: user.id })
        : null;
      if (!found) throw new RuleError(422, 'Endereço inválido.');
      address = toAddressView(found);
    }
    const items = (
      await m.findBy(MenuItem, { id: In(dto.lines.map((l) => l.itemId)) })
    ).map(toMenuItemView);
    const coupon = dto.couponCode?.trim()
      ? await m.findOneBy(Coupon, { code: normalizeCode(dto.couponCode) })
      : null;
    const couponUsesByCustomer = coupon
      ? await m.countBy(CouponUsage, { couponId: coupon.id, userId: user.id })
      : 0;
    const delivery = await this.settings.deliverySettings(m);
    const totals = quote(
      { ...delivery, items, coupons: coupon ? [coupon] : [] },
      dto.lines,
      address.neighborhood,
      dto.couponCode,
      { couponUsesByCustomer, fulfillment },
    );
    return { quote: totals, items, address };
  }

  // UPDATE condicional: dois pagamentos simultâneos nunca vendem mais do que o estoque.
  private async reserveStock(m: EntityManager, order: Order) {
    const lines = await m.findBy(OrderLine, { orderId: order.id });
    for (const [itemId, quantity] of quantities(lines)) {
      const result = await m
        .createQueryBuilder()
        .update(MenuItem)
        .set({ stock: () => 'stock - :quantity' })
        .where('id = :itemId AND active AND stock >= :quantity', {
          itemId,
          quantity,
        })
        .execute();
      if (!result.affected) {
        const name = lines.find((l) => l.itemId === itemId)!.itemName;
        throw new RuleError(409, `"${name}" esgotado.`);
      }
    }
  }

  // A trava na linha do cupom serializa os pagamentos que o usam: limites total e por cliente valem de verdade.
  private async consumeCoupon(m: EntityManager, order: Order) {
    if (!order.couponCode) return;
    const coupon = await m.findOne(Coupon, {
      where: { code: order.couponCode },
      lock: { mode: 'pessimistic_write' },
    });
    const uses = coupon
      ? await m.countBy(CouponUsage, {
          couponId: coupon.id,
          userId: order.customerId,
        })
      : 0;
    try {
      // Revalida na hora de pagar (expirou, foi desativado ou esgotou depois do pedido).
      couponDiscount(
        coupon ?? undefined,
        order.subtotalCents,
        uses,
        new Date(),
      );
    } catch (error) {
      if (error instanceof RuleError)
        throw new RuleError(
          409,
          (error.getResponse() as { message: string }).message,
        );
      throw error;
    }
    await m.increment(Coupon, { id: coupon!.id }, 'used', 1);
    await m.insert(CouponUsage, {
      couponId: coupon!.id,
      userId: order.customerId,
      orderId: order.id,
      createdAt: new Date(),
    });
  }

  private registerPayment(
    m: EntityManager,
    order: Order,
    dto: PayDto,
    status: 'APROVADO' | 'RECUSADO',
    gatewayRef: string,
  ) {
    return m.insert(Payment, {
      orderId: order.id,
      method: dto.method,
      status,
      amountCents: order.totalCents,
      gatewayRef,
      createdAt: new Date(),
    });
  }
}
