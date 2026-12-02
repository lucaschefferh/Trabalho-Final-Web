import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { DataSource, In, IsNull, Not } from 'typeorm';
import type {
  AddressDto,
  ChangePasswordDto,
  UpdateProfileDto,
} from '../dtos/auth.dto.js';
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
import { toAddressView, toUserView } from '../mappers/user.mapper.js';
import { BCRYPT_ROUNDS } from './auth.service.js';
import { NotificationsService } from './notifications.service.js';

@Injectable()
export class MeService {
  constructor(
    private readonly db: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const changes = {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.phone !== undefined && { phone: dto.phone }),
    };
    const repo = this.db.getRepository(User);
    // `deletedAt: IsNull` evita reescrever uma conta já anonimizada.
    if (Object.keys(changes).length)
      await repo.update({ id: userId, deletedAt: IsNull() }, changes);
    const user = await repo.findOneBy({ id: userId, deletedAt: IsNull() });
    if (!user) throw new UnauthorizedException('Não autenticado.');
    return toUserView(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const { currentPassword, newPassword } = dto;
    if (currentPassword === newPassword)
      throw new BadRequestException(
        'A nova senha precisa ser diferente da atual.',
      );
    await this.db.transaction(async (m) => {
      const user = await m.findOne(User, {
        where: { id: userId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new UnauthorizedException('Não autenticado.');
      // 400, não 401: um 401 faria o front tentar renovar a sessão.
      if (!(await bcrypt.compare(currentPassword, user.passwordHash)))
        throw new BadRequestException('Senha atual incorreta.');
      await m.update(
        User,
        { id: userId },
        { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS) },
      );
      // Como no reset (PRD RF1): trocar a senha derruba as sessões.
      await m.update(
        RefreshToken,
        { userId, usedAt: IsNull() },
        { usedAt: new Date() },
      );
      await this.notifications.passwordChanged(m, user);
    });
  }

  // Pedidos guardam uma cópia do endereço, então editar ou apagar não os afeta.
  async updateAddress(userId: string, id: string, dto: AddressDto) {
    const repo = this.db.getRepository(Address);
    const address = await repo.findOneBy({ id, userId });
    if (!address) throw new NotFoundException('Endereço não encontrado.');
    const { complement, ...rest } = dto;
    return toAddressView(
      await repo.save({ ...address, ...rest, complement: complement ?? null }),
    );
  }

  async removeAddress(userId: string, id: string) {
    const { affected } = await this.db
      .getRepository(Address)
      .delete({ id, userId });
    if (!affected) throw new NotFoundException('Endereço não encontrado.');
  }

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
