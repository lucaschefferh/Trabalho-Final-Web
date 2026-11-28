import type { CouponDto } from '../dtos/coupon.dto.js';
import type { Coupon } from '../models/index.js';
import { normalizeCode } from '../rules/pricing.rules.js';

export const toCouponColumns = (c: CouponDto) => ({
  code: normalizeCode(c.code),
  kind: c.kind,
  value: c.value,
  capCents: c.capCents ?? null,
  minOrderCents: c.minOrderCents,
  freeShipping: c.freeShipping,
  startsAt: c.startsAt,
  expiresAt: c.expiresAt,
  maxUses: c.maxUses,
  maxUsesPerCustomer: c.maxUsesPerCustomer,
  active: c.active,
});

export const toCouponView = ({ createdAt: _, capCents, ...c }: Coupon) => ({
  ...c,
  capCents: capCents ?? undefined,
});
