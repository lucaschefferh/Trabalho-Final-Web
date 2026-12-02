import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import type { OrderStatus, Role } from '../types/contract.js';
import {
  Coupon,
  CouponUsage,
  MenuItem,
  Order,
  OrderLine,
  OrderStatusHistory,
  Payment,
  User,
} from '../models/index.js';
import { type DomainEvent, EventsService } from './events.service.js';
import { NotificationsService } from './notifications.service.js';
import { PaymentGateway } from './payment.gateway.js';
import { canTransition, isExpired } from '../rules/order-state.rules.js';

export interface Actor {
  kind: Role | 'SISTEMA';
  userId: string | null;
  label: string; // aparece no histórico
}
export const SYSTEM: Actor = {
  kind: 'SISTEMA',
  userId: null,
  label: 'Sistema',
};
// Do cliente o histórico não guarda o nome: a cozinha e as entregas também leem o histórico.
export const actorOf = (user: User): Actor => ({
  kind: user.role,
  userId: user.id,
  label: user.role === 'CLIENTE' ? 'Cliente' : user.name,
});

export interface Tx {
  m: EntityManager;
  emit: (event: DomainEvent) => void; // sai só depois do commit
}

const STAFF: Role[] = ['COZINHEIRO', 'ENTREGADOR', 'ADMIN'];

// Único lugar que muda o status de um pedido (PRD §6).
@Injectable()
export class OrderLifecycle {
  constructor(
    private readonly db: DataSource,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
    private readonly gateway: PaymentGateway,
  ) {}

  // Executa em transação e publica os eventos somente após o commit.
  async run<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    const pending: DomainEvent[] = [];
    const result = await this.db.transaction((m) =>
      work({ m, emit: (e) => pending.push(e) }),
    );
    pending.forEach((e) => this.events.publish(e));
    return result;
  }

  // Trava a linha do pedido até o fim da transação.
  async lock(
    m: EntityManager,
    id: string,
    where: { customerId?: string; courierId?: string } = {},
    notFound = 'Pedido não encontrado.',
  ) {
    const order = await m.findOne(Order, {
      where: { id, ...where },
      lock: { mode: 'pessimistic_write' },
    });
    if (!order) throw new RuleError(404, notFound);
    return order;
  }

  async transition(
    tx: Tx,
    order: Order,
    to: OrderStatus,
    actor: Actor,
    changes: Partial<Order> = {},
  ) {
    const from = order.status;
    if (!canTransition(from, to, actor.kind, order.fulfillment))
      throw new RuleError(
        409,
        'Este pedido mudou de situação. A lista foi atualizada.',
      );
    Object.assign(order, changes, { status: to, statusChangedAt: new Date() });
    await tx.m.save(order);
    await this.record(tx, order, from, actor);
  }

  // Histórico, e-mail e eventos de uma mudança já gravada.
  async record(tx: Tx, order: Order, from: OrderStatus | null, actor: Actor) {
    const to = order.status;
    await tx.m.insert(OrderStatusHistory, {
      orderId: order.id,
      from,
      to,
      at: order.statusChangedAt,
      by: actor.label,
      byUserId: actor.userId,
    });
    if (from === null) return; // criação: ninguém é avisado antes do pagamento
    await this.notifications.orderStatus(tx.m, order);

    const data = { orderId: order.id, status: to };
    tx.emit({
      type: 'order.status',
      data,
      customerId: order.customerId,
      roles: STAFF,
    });
    if (to === 'PAGO')
      tx.emit({
        type: 'order.new',
        data: { orderId: order.id },
        roles: ['COZINHEIRO', 'ADMIN'],
      });
    // Retirada não passa pelo entregador: só pedido de entrega entra na fila dele.
    if (to === 'PRONTO' && order.fulfillment === 'ENTREGA')
      tx.emit({
        type: 'order.ready',
        data: { orderId: order.id },
        roles: ['ENTREGADOR'],
      });
  }

  // Pedido já pago devolve estoque, libera o cupom e estorna; não pago não tem o que devolver.
  async cancel(tx: Tx, order: Order, actor: Actor) {
    if (
      !canTransition(order.status, 'CANCELADO', actor.kind, order.fulfillment)
    )
      throw new RuleError(409, 'Este pedido já mudou de situação.');
    const changes: Partial<Order> = { expiresAt: null };
    if (order.status !== 'AGUARDANDO_PAGAMENTO') {
      const lines = await tx.m.findBy(OrderLine, { orderId: order.id });
      for (const [itemId, quantity] of quantities(lines))
        await tx.m.increment(MenuItem, { id: itemId }, 'stock', quantity);

      const usage = await tx.m.findOneBy(CouponUsage, { orderId: order.id });
      if (usage) {
        await tx.m.delete(CouponUsage, usage.id);
        await tx.m.decrement(Coupon, { id: usage.couponId }, 'used', 1);
      }
      for (const payment of await tx.m.findBy(Payment, {
        orderId: order.id,
        status: 'APROVADO',
      })) {
        await this.gateway.refund(payment.gatewayRef);
        await tx.m.update(Payment, payment.id, {
          status: 'ESTORNADO',
          refundedAt: new Date(),
        });
      }
      changes.paymentStatus = 'ESTORNADO';
    }
    await this.transition(tx, order, 'CANCELADO', actor, changes);
  }

  // Cancela quem passou dos 15 minutos sem pagar.
  async expireDue() {
    const due = await this.db
      .getRepository(Order)
      .createQueryBuilder('o')
      .select('o.id', 'id')
      .where(`o.status = 'AGUARDANDO_PAGAMENTO' AND o."expiresAt" < :now`, {
        now: new Date(),
      })
      .getRawMany<{ id: string }>();
    for (const { id } of due) {
      await this.run(async (tx) => {
        const order = await this.lock(tx.m, id);
        if (isExpired(order)) await this.cancel(tx, order, SYSTEM); // pode ter sido pago nesse meio tempo
      });
    }
    return due.length;
  }
}

// Soma por item, em ordem fixa de id (evita deadlock entre transações que travam os mesmos itens).
export function quantities(
  lines: { itemId: string; quantity: number }[],
): [string, number][] {
  const total = new Map<string, number>();
  for (const l of lines)
    total.set(l.itemId, (total.get(l.itemId) ?? 0) + l.quantity);
  return [...total].sort(([a], [b]) => a.localeCompare(b));
}
