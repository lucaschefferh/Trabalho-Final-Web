import { Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { DataSource, In, IsNull } from 'typeorm';
import type { NewStaffDto } from '../dtos/staff.dto.js';
import { RuleError } from '../errors/rule-error.js';
import { toStaffView } from '../mappers/staff.mapper.js';
import { RefreshToken, User } from '../models/index.js';
import { STAFF_ROLES } from '../types/contract.js';
import { newId } from '../utils/helpers.js';
import { BCRYPT_ROUNDS, normalizeEmail } from './auth.service.js';

// Usuários internos (PRD §4).
@Injectable()
export class StaffService {
  constructor(private readonly db: DataSource) {}

  async list() {
    const users = await this.db.getRepository(User).find({
      where: { role: In([...STAFF_ROLES]), deletedAt: IsNull() },
      order: { createdAt: 'ASC', name: 'ASC' },
    });
    return users.map(toStaffView);
  }

  async create(dto: NewStaffDto) {
    const repo = this.db.getRepository(User);
    const email = normalizeEmail(dto.email);
    if (!dto.name.trim())
      throw new RuleError(422, 'Informe nome e um e-mail válido.');
    if (await repo.existsBy({ email }))
      throw new RuleError(409, 'E-mail já cadastrado.');
    const user = await repo.save(
      repo.create({
        id: newId(),
        name: dto.name.trim(),
        email,
        phone: '',
        passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
        role: dto.role,
        emailVerified: true, // criado pelo administrador
        active: true,
        createdAt: new Date(),
      }),
    );
    return toStaffView(user);
  }

  async setActive(adminId: string, id: string, active: boolean) {
    return this.db.transaction(async (m) => {
      const user = await m.findOneBy(User, { id, role: In([...STAFF_ROLES]) });
      if (!user) throw new RuleError(404, 'Usuário não encontrado.');
      if (user.id === adminId && !active)
        throw new RuleError(409, 'Você não pode desativar a própria conta.');
      user.active = active;
      await m.update(User, id, { active });
      if (!active)
        await m.update(
          RefreshToken,
          { userId: id, usedAt: IsNull() },
          { usedAt: new Date() },
        );
      return toStaffView(user);
    });
  }
}
