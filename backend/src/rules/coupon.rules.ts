import type { CouponDto } from '../dtos/coupon.dto.js';

// Rejeita datas impossíveis como 2026-02-31.
const isDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

export function validateCoupon(c: CouponDto): string | null {
  if (!/^[A-Z0-9_-]{3,20}$/i.test(c.code.trim()))
    return 'O código deve ter de 3 a 20 letras, números, - ou _.';
  if (c.kind === 'PERCENT' && !(c.value > 0 && c.value <= 100))
    return 'O percentual deve ficar entre 1 e 100.';
  if (c.kind === 'FIXED' && !(c.value >= 0))
    return 'O valor do desconto não pode ser negativo.';
  if ((c.capCents ?? 0) < 0 || c.minOrderCents < 0)
    return 'Os valores não podem ser negativos.';
  if (!isDate(c.startsAt) || !isDate(c.expiresAt))
    return 'Informe datas válidas.';
  if (c.expiresAt < c.startsAt)
    return 'A data final não pode ser anterior à inicial.';
  if (!(c.maxUses >= 1) || !(c.maxUsesPerCustomer >= 1))
    return 'Os limites de uso devem ser de pelo menos 1.';
  return null;
}
