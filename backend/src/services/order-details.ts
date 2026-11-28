import { type EntityManager, In } from 'typeorm';
import {
  type Order,
  OrderLine,
  OrderStatusHistory,
  Review,
} from '../models/index.js';

const lineView = (l: OrderLine) => ({
  itemId: l.itemId,
  choiceIds: l.choiceIds,
  addonIds: l.addonIds,
  itemName: l.itemName,
  imageUrl: l.imageUrl ?? undefined,
  quantity: l.quantity,
  unitPriceCents: l.unitPriceCents,
  choices: l.choices,
  addons: l.addons,
  removedIngredients: l.removedIngredients,
  note: l.note ?? undefined,
});

// Carrega linhas, histórico e avaliações de vários pedidos com uma consulta por tabela.
export async function loadDetails(m: EntityManager, orders: Order[]) {
  const where = { orderId: In(orders.map((o) => o.id)) };
  const empty = orders.length === 0;
  const lines = empty
    ? []
    : await m.find(OrderLine, { where, order: { id: 'ASC' } });
  const history = empty
    ? []
    : await m.find(OrderStatusHistory, { where, order: { id: 'ASC' } });
  const reviews = empty
    ? []
    : await m.find(Review, { where, order: { id: 'ASC' } });

  return orders.map((order) => ({
    order,
    lines: lines.filter((l) => l.orderId === order.id).map(lineView),
    history: history
      .filter((h) => h.orderId === order.id)
      .map((h) => ({
        from: h.from,
        to: h.to,
        at: h.at.toISOString(),
        by: h.by,
      })),
    reviews: reviews
      .filter((r) => r.orderId === order.id)
      .map((r) => ({
        target: r.target,
        rating: r.rating,
        comment: r.comment ?? undefined,
        createdAt: r.createdAt.toISOString(),
      })),
  }));
}
export type Details = Awaited<ReturnType<typeof loadDetails>>[number];
