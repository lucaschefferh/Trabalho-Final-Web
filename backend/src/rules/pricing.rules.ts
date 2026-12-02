import { RuleError } from '../errors/rule-error.js';
import type {
  Fulfillment,
  MenuItemView,
  OrderLineInput,
  Quote,
} from '../types/contract.js';
import { localDate } from '../utils/helpers.js';

// Regras de preço, cupom e frete (contrato: frontend/mocks/pricing.spec.ts). Funções puras.

export interface CouponRule {
  code: string;
  kind: 'PERCENT' | 'FIXED';
  value: number;
  capCents?: number | null;
  minOrderCents: number;
  freeShipping: boolean;
  startsAt: string; // AAAA-MM-DD
  expiresAt: string;
  maxUses: number;
  maxUsesPerCustomer: number;
  used: number;
  active: boolean;
}

export interface Catalog {
  items: MenuItemView[];
  coupons: CouponRule[];
  zones: { name: string; km: number }[];
  bands: { upToKm: number; feeCents: number }[];
  freeShippingMinCents: number;
}

export const normalizeCode = (code: string) => code.trim().toUpperCase();

export function unitPrice(item: MenuItemView, line: OrderLineInput): number {
  const choices = item.optionGroups
    .flatMap((g) => g.choices)
    .filter((c) => line.choiceIds.includes(c.id));
  const addons = item.addons.filter((a) => line.addonIds.includes(a.id));
  return (
    item.priceCents +
    [...choices, ...addons].reduce((sum, c) => sum + c.priceCents, 0)
  );
}

export function validateLine(
  item: MenuItemView | undefined,
  line: OrderLineInput,
): MenuItemView {
  if (!item || !item.active) throw new RuleError(404, 'Item não encontrado.');
  if (!Number.isInteger(line.quantity) || line.quantity < 1)
    throw new RuleError(422, 'Quantidade inválida.');
  if (item.stock < line.quantity)
    throw new RuleError(409, `"${item.name}" esgotado.`);
  for (const g of item.optionGroups) {
    const n = g.choices.filter((c) => line.choiceIds.includes(c.id)).length;
    if (n < g.min || n > g.max) {
      const range = g.min === g.max ? `${g.min}` : `${g.min} a ${g.max}`;
      throw new RuleError(
        422,
        `Escolha ${range} opção(ões) em "${g.name}" (${item.name}).`,
      );
    }
  }
  // Nunca confiar no front: ids e ingredientes precisam existir no item.
  const choiceIds = new Set(
    item.optionGroups.flatMap((g) => g.choices.map((c) => c.id)),
  );
  const addonIds = new Set(item.addons.map((a) => a.id));
  if (
    line.choiceIds.some((c) => !choiceIds.has(c)) ||
    line.addonIds.some((a) => !addonIds.has(a)) ||
    line.removedIngredients.some((r) => !item.removableIngredients.includes(r))
  )
    throw new RuleError(
      422,
      `As opções de "${item.name}" mudaram. Remova o item e adicione de novo.`,
    );
  return item;
}

export function couponDiscount(
  coupon: CouponRule | undefined,
  subtotalCents: number,
  usesByCustomer: number,
  now: Date,
): number {
  if (!coupon || !coupon.active) throw new RuleError(422, 'Cupom inválido.');
  // Decisão do produto: a data final (`expiresAt`) é só informativa, cupom vencido ainda pode ser usado.
  // O início continua valendo, no fuso da loja.
  if (localDate(now) < coupon.startsAt)
    throw new RuleError(422, 'Este cupom ainda não está valendo.');
  if (coupon.used >= coupon.maxUses)
    throw new RuleError(422, 'Cupom esgotado.');
  if (usesByCustomer >= coupon.maxUsesPerCustomer)
    throw new RuleError(
      422,
      'Você já usou este cupom o número máximo de vezes.',
    );
  if (subtotalCents < coupon.minOrderCents) {
    const min = (coupon.minOrderCents / 100).toFixed(2).replace('.', ',');
    throw new RuleError(422, `Pedido mínimo de R$ ${min} para este cupom.`);
  }
  const discount =
    coupon.kind === 'PERCENT'
      ? Math.min(
          Math.floor((subtotalCents * coupon.value) / 100),
          coupon.capCents ?? Infinity,
        )
      : coupon.value;
  return Math.min(discount, subtotalCents); // nunca total negativo
}

export function quote(
  catalog: Catalog,
  lines: OrderLineInput[],
  neighborhood: string,
  couponCode?: string,
  ctx: {
    couponUsesByCustomer?: number;
    now?: Date;
    fulfillment?: Fulfillment;
  } = {},
): Quote {
  if (lines.length === 0) throw new RuleError(422, 'Carrinho vazio.');

  const wanted = new Map<string, number>(); // o mesmo item pode aparecer em várias linhas
  const subtotal = lines.reduce((sum, line) => {
    const item = validateLine(
      catalog.items.find((m) => m.id === line.itemId),
      line,
    );
    const total = (wanted.get(item.id) ?? 0) + line.quantity;
    wanted.set(item.id, total);
    if (total > item.stock)
      throw new RuleError(409, `"${item.name}" esgotado.`);
    return sum + unitPrice(item, line) * line.quantity;
  }, 0);

  let discount = 0;
  let coupon: CouponRule | undefined;
  if (couponCode?.trim()) {
    coupon = catalog.coupons.find((c) => c.code === normalizeCode(couponCode));
    discount = couponDiscount(
      coupon,
      subtotal,
      ctx.couponUsesByCustomer ?? 0,
      ctx.now ?? new Date(),
    );
  }

  // Retirada na loja: sem frete, sem zona de entrega e sem benefício de frete grátis (não há o que abater).
  if (ctx.fulfillment === 'RETIRADA')
    return {
      fulfillment: 'RETIRADA',
      subtotalCents: subtotal,
      discountCents: discount,
      deliveryFeeCents: 0,
      freeShipping: false,
      totalCents: subtotal - discount,
      couponCode: coupon?.code,
    };

  const zone = catalog.zones.find((z) => z.name === neighborhood);
  const band =
    zone &&
    [...catalog.bands]
      .sort((a, b) => a.upToKm - b.upToKm)
      .find((b) => zone.km <= b.upToKm);
  if (!zone || !band)
    throw new RuleError(422, 'Não entregamos neste endereço.');

  const freeShipping =
    !!coupon?.freeShipping ||
    subtotal - discount >= catalog.freeShippingMinCents;
  const deliveryFeeCents = freeShipping ? 0 : band.feeCents;

  return {
    fulfillment: 'ENTREGA',
    subtotalCents: subtotal,
    discountCents: discount,
    deliveryFeeCents,
    freeShipping,
    totalCents: subtotal - discount + deliveryFeeCents,
    couponCode: coupon?.code,
  };
}
