import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import { toAdminView } from '../mappers/order.mapper.js';
import { Order, type User } from '../models/index.js';
import type { OrderStatus } from '../types/contract.js';
import { loadDetails } from './order-details.js';
import { actorOf, OrderLifecycle } from './order-lifecycle.service.js';

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly db: DataSource,
    private readonly lifecycle: OrderLifecycle,
  ) {}

  async list(status?: OrderStatus) {
    await this.lifecycle.expireDue();
    const orders = await this.db
      .getRepository(Order)
      .find({ where: status ? { status } : {}, order: { createdAt: 'DESC' } });
    return (await loadDetails(this.db.manager, orders)).map(toAdminView);
  }

  // O admin cancela em qualquer etapa antes de ENTREGUE, inclusive em entrega.
  cancel(user: User, id: string) {
    return this.lifecycle.run(async (tx) => {
      const order = await this.lifecycle.lock(tx.m, id);
      if (order.status === 'ENTREGUE' || order.status === 'CANCELADO')
        throw new RuleError(409, 'Este pedido já foi finalizado.');
      await this.lifecycle.cancel(tx, order, actorOf(user));
      const [details] = await loadDetails(tx.m, [order]);
      return toAdminView(details);
    });
  }
}
