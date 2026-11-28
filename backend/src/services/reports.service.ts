import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import type { OrderStatus } from '../types/contract.js';
import { localDate, TZ } from '../utils/helpers.js';
import {
  Order,
  OrderLine,
  OrderStatusHistory,
  Review,
  User,
} from '../models/index.js';
import { average } from '../rules/review.rules.js';

// RF10: somente leitura. Nunca expõe e-mail ou telefone.
@Injectable()
export class ReportsService {
  constructor(private readonly db: DataSource) {}

  async build(
    from = localDate(new Date(Date.now() - 29 * 864e5)), // padrão: últimos 30 dias
    to = localDate(new Date()),
  ) {
    // Datas inexistentes (ex.: 31/02) viram erro 422, e não 500 do banco.
    for (const d of [from, to])
      if (!new Date(`${d}T00:00:00Z`).toJSON()?.startsWith(d))
        throw new RuleError(422, 'Data inválida.');

    const m = this.db.manager;
    // O período é contado em dias no fuso da loja.
    const orders = await m
      .getRepository(Order)
      .createQueryBuilder('o')
      .where(`(o."createdAt" AT TIME ZONE :tz)::date BETWEEN :from AND :to`, {
        tz: TZ,
        from,
        to,
      })
      .getMany();
    const ids = orders.map((o) => o.id);
    const approved = orders.filter((o) => o.paymentStatus === 'APROVADO'); // estornado não conta
    const approvedIds = new Set(approved.map((o) => o.id));

    const where = { orderId: In(ids) };
    const lines = ids.length
      ? await m.find(OrderLine, { where, order: { id: 'ASC' } })
      : [];
    const reviews = ids.length ? await m.findBy(Review, where) : [];
    const paid = ids.length
      ? await m.findBy(OrderStatusHistory, { ...where, to: 'PAGO' })
      : [];

    const byStatus: Partial<Record<OrderStatus, number>> = {};
    for (const o of orders) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;

    const items = new Map<string, number>();
    for (const l of lines)
      if (approvedIds.has(l.orderId))
        items.set(l.itemName, (items.get(l.itemName) ?? 0) + l.quantity);

    const coupons = new Map<string, { uses: number; discountCents: number }>();
    for (const o of approved) {
      if (!o.couponCode) continue;
      const c = coupons.get(o.couponCode) ?? { uses: 0, discountCents: 0 };
      c.uses++;
      c.discountCents += o.discountCents;
      coupons.set(o.couponCode, c);
    }

    const revenueCents = approved.reduce((s, o) => s + o.totalCents, 0);
    return {
      from,
      to,
      ordersCount: new Set(paid.map((h) => h.orderId)).size, // pedidos que chegaram a ser pagos
      revenueCents,
      avgTicketCents: approved.length
        ? Math.round(revenueCents / approved.length)
        : 0,
      byStatus,
      topItems: [...items]
        .map(([name, quantity]) => ({ name, quantity }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 10),
      coupons: [...coupons]
        .map(([code, v]) => ({ code, ...v }))
        .sort((a, b) => b.uses - a.uses),
      ratings: await this.ratings(orders, reviews),
    };
  }

  // Média do pedido e, por entregador, só as notas COURIER dos pedidos dele.
  private async ratings(orders: Order[], reviews: Review[]) {
    const orderRatings = reviews
      .filter((r) => r.target === 'ORDER')
      .map((r) => r.rating);
    const byCourier = new Map<string, number[]>();
    for (const r of reviews) {
      const courierId =
        r.target === 'COURIER' &&
        orders.find((o) => o.id === r.orderId)?.courierId;
      if (courierId)
        byCourier.set(courierId, [
          ...(byCourier.get(courierId) ?? []),
          r.rating,
        ]);
    }
    const users = byCourier.size
      ? await this.db
          .getRepository(User)
          .findBy({ id: In([...byCourier.keys()]) })
      : [];
    return {
      orderAvg: average(orderRatings),
      orderCount: orderRatings.length,
      couriers: [...byCourier]
        .map(([id, ratings]) => ({
          name: users.find((u) => u.id === id)?.name ?? 'Entregador',
          avg: average(ratings)!,
          count: ratings.length,
        }))
        .sort((a, b) => b.avg - a.avg),
    };
  }
}
