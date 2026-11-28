import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import { toAssignedView, toQueueView } from '../mappers/order.mapper.js';
import { Order, type User } from '../models/index.js';
import { loadDetails } from './order-details.js';
import { actorOf, OrderLifecycle } from './order-lifecycle.service.js';

// Fila e entregas do entregador (RF7).
@Injectable()
export class DeliveriesService {
  constructor(
    private readonly db: DataSource,
    private readonly lifecycle: OrderLifecycle,
  ) {}

  async queue() {
    const orders = await this.db
      .getRepository(Order)
      .find({ where: { status: 'PRONTO' }, order: { readyAt: 'ASC' } });
    return (await loadDetails(this.db.manager, orders)).map(toQueueView);
  }

  async mine(courierId: string) {
    const orders = await this.db.getRepository(Order).find({
      where: { courierId, status: In(['SAIU_PARA_ENTREGA', 'ENTREGUE']) },
      order: { statusChangedAt: 'DESC' },
    });
    return (await loadDetails(this.db.manager, orders)).map(toAssignedView);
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
        .where(`id = :id AND status = 'PRONTO'`, { id })
        .execute();
      if (!result.affected) {
        if (!(await tx.m.existsBy(Order, { id })))
          throw new RuleError(404, 'Pedido não encontrado.');
        throw new RuleError(
          409,
          'Este pedido já foi aceito por outro entregador.',
        );
      }
      const order = await tx.m.findOneByOrFail(Order, { id });
      await this.lifecycle.record(tx, order, 'PRONTO', actorOf(user));
      const [details] = await loadDetails(tx.m, [order]);
      return toAssignedView(details);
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
      const [details] = await loadDetails(tx.m, [order]);
      return toAssignedView(details);
    });
  }
}
