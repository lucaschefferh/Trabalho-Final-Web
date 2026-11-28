import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { CouponDto } from '../dtos/coupon.dto.js';
import { RuleError } from '../errors/rule-error.js';
import { toCouponColumns, toCouponView } from '../mappers/coupon.mapper.js';
import { Coupon } from '../models/index.js';
import { validateCoupon } from '../rules/coupon.rules.js';
import { normalizeCode } from '../rules/pricing.rules.js';
import { newId } from '../utils/helpers.js';

@Injectable()
export class CouponsService {
  constructor(private readonly db: DataSource) {}

  async list() {
    const coupons = await this.db
      .getRepository(Coupon)
      .find({ order: { createdAt: 'ASC', code: 'ASC' } });
    return coupons.map(toCouponView);
  }

  async create(dto: CouponDto) {
    await this.assertValid(dto);
    const repo = this.db.getRepository(Coupon);
    const saved = await repo.save(
      repo.create({
        ...toCouponColumns(dto),
        id: newId(),
        used: 0,
        createdAt: new Date(),
      }),
    );
    return toCouponView(saved);
  }

  async update(id: string, dto: CouponDto) {
    const repo = this.db.getRepository(Coupon);
    if (!(await repo.existsBy({ id })))
      throw new RuleError(404, 'Cupom não encontrado.');
    await this.assertValid(dto, id);
    await repo.update(id, toCouponColumns(dto)); // `used` é do sistema e não muda aqui
    return toCouponView(await repo.findOneByOrFail({ id }));
  }

  async remove(id: string) {
    await this.db.transaction(async (m) => {
      const coupon = await m.findOne(Coupon, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!coupon) throw new RuleError(404, 'Cupom não encontrado.');
      if (coupon.used > 0)
        throw new RuleError(
          409,
          'Este cupom já foi usado. Desative-o em vez de excluir, para manter o histórico.',
        );
      await m.delete(Coupon, id);
    });
  }

  private async assertValid(dto: CouponDto, selfId?: string) {
    const problem = validateCoupon(dto);
    if (problem) throw new RuleError(422, problem);
    const same = await this.db
      .getRepository(Coupon)
      .findOneBy({ code: normalizeCode(dto.code) });
    if (same && same.id !== selfId)
      throw new RuleError(409, 'Esse código já existe em outro cupom.');
  }
}
