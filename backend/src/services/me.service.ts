import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { DataSource, In, Not } from 'typeorm';
import type { AddressDto } from '../dtos/auth.dto.js';
import { newId } from '../utils/helpers.js';
import {
  Address,
  EmailOutbox,
  EmailVerificationToken,
  Order,
  OrderLine,
  OrderStatusHistory,
  PasswordResetToken,
  RefreshToken,
  Review,
  User,
} from '../models/index.js';
import { toAddressView } from '../mappers/user.mapper.js';

@Injectable()
export class MeService {
  constructor(private readonly db: DataSource) {}

  async addresses(userId: string) {
    const list = await this.db
      .getRepository(Address)
      .find({ where: { userId }, order: { createdAt: 'ASC' } });
    return list.map(toAddressView);
  }

  async addAddress(userId: string, dto: AddressDto) {
    const repo = this.db.getRepository(Address);
    const saved = await repo.save(
      repo.create({ ...dto, id: newId(), userId, createdAt: new Date() }),
    );
    return toAddressView(saved);
  }

  // Exclusão = anonimização (LGPD): pedidos e avaliações ficam, sem identificação.
  async deleteAccount(userId: string) {
    await this.db.transaction(async (m) => {
      // A trava na linha do usuário impede que um pedido seja criado no meio da exclusão.
      const user = await m.findOne(User, {
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user || user.deletedAt)
        throw new UnauthorizedException('Não autenticado.');
      const active = await m.existsBy(Order, {
        customerId: userId,
        status: Not(In(['ENTREGUE', 'CANCELADO'])),
      });
      if (active)
        throw new ConflictException(
          'Você tem um pedido em andamento. Conclua-o antes de excluir a conta.',
        );

      const orders = await m.findBy(Order, { customerId: userId });
      for (const order of orders) {
        await m.update(Order, order.id, {
          customerName: 'Cliente removido',
          // Fica só o bairro, para os relatórios.
          address: {
            id: '',
            cep: '',
            street: '',
            number: '',
            neighborhood: order.address.neighborhood,
          },
        });
      }
      const orderIds = orders.map((o) => o.id);
      if (orderIds.length) {
        await m.update(OrderLine, { orderId: In(orderIds) }, { note: null }); // texto livre
        await m.update(Review, { orderId: In(orderIds) }, { comment: null });
      }
      await m.update(
        OrderStatusHistory,
        { byUserId: userId },
        { byUserId: null },
      );

      await m.delete(Address, { userId });
      for (const token of [
        RefreshToken,
        EmailVerificationToken,
        PasswordResetToken,
      ])
        await m.delete(token, { userId });
      await m.delete(EmailOutbox, { recipient: user.email });
      await m.update(User, userId, {
        name: 'Cliente removido',
        email: `removido-${userId}@anonimo.invalid`,
        phone: '',
        passwordHash: '',
        active: false,
        deletedAt: new Date(),
      });
    });
  }
}
