import { Injectable } from '@nestjs/common';
import { DataSource, In, IsNull, Not } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import {
  toKitchenHistoryView,
  toKitchenView,
} from '../mappers/order.mapper.js';
import { Order, type User } from '../models/index.js';
import type { OrderStatus } from '../types/contract.js';
import { loadDetails } from './order-details.js';
import { actorOf, OrderLifecycle } from './order-lifecycle.service.js';

export const HISTORY_LIMIT = 20;
// Pedidos que já saíram da fila da cozinha.
const HISTORY_STATUSES: OrderStatus[] = [
  'PRONTO',
  'SAIU_PARA_ENTREGA',
  'ENTREGUE',
  'CANCELADO',
];

export type KitchenAction = 'start' | 'ready' | 'cancel';
const FROM: Record<KitchenAction, OrderStatus[]> = {
  start: ['PAGO'],
  ready: ['EM_PREPARO'],
  cancel: ['PAGO', 'EM_PREPARO', 'PRONTO'],
};

// Fila da cozinha (RF6), sem dados pessoais do cliente.
@Injectable()
export class KitchenService {
  constructor(
    private readonly db: DataSource,
    private readonly lifecycle: OrderLifecycle,
  ) {}

  async list() {
    const orders = await this.db.getRepository(Order).find({
      where: { status: In(['PAGO', 'EM_PREPARO']) }, // pedido não pago nunca aparece aqui
      order: { paidAt: 'ASC' }, // ordem de chegada
    });
    return (await loadDetails(this.db.manager, orders)).map(toKitchenView);
  }

  // Últimos pedidos atendidos, do mais recente para o mais antigo. `paidAt` não nulo: pedido que
  // nunca foi pago (expirou ou foi cancelado antes do pagamento) nunca passou pela cozinha.
  async history() {
    const orders = await this.db.getRepository(Order).find({
      where: { status: In(HISTORY_STATUSES), paidAt: Not(IsNull()) },
      order: { statusChangedAt: 'DESC' },
      take: HISTORY_LIMIT,
    });
    return (await loadDetails(this.db.manager, orders)).map(
      toKitchenHistoryView,
    );
  }

  act(action: KitchenAction, user: User, id: string) {
    return this.lifecycle.run(async (tx) => {
      const order = await this.lifecycle.lock(tx.m, id);
      if (!FROM[action].includes(order.status))
        throw new RuleError(
          409,
          'Este pedido mudou de situação. A lista foi atualizada.',
        );
      if (action === 'start')
        await this.lifecycle.transition(tx, order, 'EM_PREPARO', actorOf(user));
      if (action === 'ready')
        await this.lifecycle.transition(tx, order, 'PRONTO', actorOf(user), {
          readyAt: new Date(),
        });
      if (action === 'cancel')
        await this.lifecycle.cancel(tx, order, actorOf(user));
      const [details] = await loadDetails(tx.m, [order]);
      return toKitchenView(details);
    });
  }
}
