import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, In } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import { toAssignedView, toQueueView } from '../mappers/order.mapper.js';
import { Order, Payment, User } from '../models/index.js';
import { type Details, loadDetails } from './order-details.js';
import type { PaymentMethod } from '../types/contract.js';
import { actorOf, OrderLifecycle } from './order-lifecycle.service.js';

// Fila e entregas do entregador (RF7).
@Injectable()
export class DeliveriesService {
  constructor(
    private readonly db: DataSource,
    private readonly lifecycle: OrderLifecycle,
  ) {}

  async queue() {
    const orders = await this.db.getRepository(Order).find({
      where: { status: 'PRONTO', fulfillment: 'ENTREGA' }, // retirada nunca entra na fila
      order: { readyAt: 'ASC' },
    });
    const details = await loadDetails(this.db.manager, orders);
    const methods = await this.paymentMethods(this.db.manager, details);
    return details.map((d) => toQueueView(d, methods.get(d.order.id)));
  }

  // Forma do pagamento aprovado de cada pedido (uma consulta para todos).
  private async paymentMethods(m: EntityManager, details: Details[]) {
    if (!details.length) return new Map<string, PaymentMethod>();
    const payments = await m.find(Payment, {
      where: {
        orderId: In(details.map((d) => d.order.id)),
        status: 'APROVADO',
      },
      select: { orderId: true, method: true },
    });
    return new Map(payments.map((p) => [p.orderId, p.method]));
  }

  async mine(courierId: string) {
    const orders = await this.db.getRepository(Order).find({
      where: { courierId, status: In(['SAIU_PARA_ENTREGA', 'ENTREGUE']) },
      order: { statusChangedAt: 'DESC' },
    });
    return this.assigned(
      this.db.manager,
      await loadDetails(this.db.manager, orders),
    );
  }

  // Telefone do cliente só para entrega em andamento e só aqui, onde o pedido já é do entregador logado:
  // entregue, ele deixa de aparecer. Conta anonimizada (telefone vazio) não mostra nada.
  private async assigned(m: EntityManager, details: Details[]) {
    const active = (d: Details) => d.order.status === 'SAIU_PARA_ENTREGA';
    const ids = [
      ...new Set(details.filter(active).map((d) => d.order.customerId)),
    ];
    const users = ids.length
      ? await m.find(User, {
          where: { id: In(ids) },
          select: { id: true, phone: true },
        })
      : [];
    const phones = new Map(users.map((u) => [u.id, u.phone]));
    const methods = await this.paymentMethods(m, details);
    return details.map((d) =>
      toAssignedView(d, {
        customerPhone: active(d) ? phones.get(d.order.customerId) : undefined,
        paymentMethod: methods.get(d.order.id),
      }),
    );
  }

  // Concorrência: o UPDATE só acontece se o pedido ainda estiver PRONTO; quem perde recebe 409.
  accept(user: User, id: string) {
    return this.lifecycle.run(async (tx) => {
      const result = await tx.m
        .createQueryBuilder()
        .update(Order)
        .set({
          status: 'SAIU_PARA_ENTREGA',
          courierId: user.id,
          courierName: user.name,
          statusChangedAt: new Date(),
        })
        .where(`id = :id AND status = 'PRONTO' AND fulfillment = 'ENTREGA'`, {
          id,
        })
        .execute();
      if (!result.affected) {
        const found = await tx.m.findOne(Order, {
          where: { id },
          select: { id: true, fulfillment: true },
        });
        if (!found) throw new RuleError(404, 'Pedido não encontrado.');
        if (found.fulfillment === 'RETIRADA')
          throw new RuleError(409, 'Este pedido é para retirada na loja.');
        throw new RuleError(
          409,
          'Este pedido já foi aceito por outro entregador.',
        );
      }
      const order = await tx.m.findOneByOrFail(Order, { id });
      await this.lifecycle.record(tx, order, 'PRONTO', actorOf(user));
      const [view] = await this.assigned(
        tx.m,
        await loadDetails(tx.m, [order]),
      );
      return view;
    });
  }

  deliver(user: User, id: string) {
    return this.lifecycle.run(async (tx) => {
      // Só o entregador atribuído enxerga a entrega.
      const order = await this.lifecycle.lock(
        tx.m,
        id,
        { courierId: user.id },
        'Entrega não encontrada.',
      );
      if (order.status !== 'SAIU_PARA_ENTREGA')
        throw new RuleError(409, 'Esta entrega não está em andamento.');
      await this.lifecycle.transition(tx, order, 'ENTREGUE', actorOf(user));
      const [view] = await this.assigned(
        tx.m,
        await loadDetails(tx.m, [order]),
      );
      return view;
    });
  }
}
