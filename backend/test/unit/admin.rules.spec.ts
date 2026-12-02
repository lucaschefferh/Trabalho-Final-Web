import type { MenuItemDto } from '../../src/dtos/menu.dto.js';
import { validateCoupon } from '../../src/rules/coupon.rules.js';
import { validateDelivery } from '../../src/rules/delivery.rules.js';
import { validateItem } from '../../src/rules/item.rules.js';
import { MockPaymentGateway } from '../../src/services/payment.gateway.js';

const coupon = {
  code: 'PROMO10',
  kind: 'PERCENT' as const,
  value: 10,
  minOrderCents: 0,
  freeShipping: false,
  startsAt: '2026-01-01',
  expiresAt: '2026-12-31',
  maxUses: 10,
  maxUsesPerCustomer: 1,
  active: true,
};
const item: MenuItemDto = {
  categoryId: 'c1',
  name: 'Lanche',
  description: '',
  priceCents: 1000,
  stock: 1,
  active: true,
  addons: [],
  removableIngredients: [],
  optionGroups: [
    {
      name: 'Ponto',
      min: 1,
      max: 1,
      choices: [{ name: 'Ao ponto', priceCents: 0 }],
    },
  ],
};
const delivery = {
  freeShippingMinCents: 8000,
  bands: [{ upToKm: 3, feeCents: 500 }],
  zones: [{ name: 'Centro', km: 2 }],
};

describe('regras do administrador', () => {
  it('cupom', () => {
    expect(validateCoupon(coupon)).toBeNull();
    expect(validateCoupon({ ...coupon, value: 101 })).toMatch(/percentual/);
    expect(validateCoupon({ ...coupon, expiresAt: '2025-01-01' })).toMatch(
      /data final/,
    );
    expect(validateCoupon({ ...coupon, expiresAt: '2026-02-31' })).toMatch(
      /datas válidas/,
    );
  });
  it('item do cardápio', () => {
    expect(validateItem(item)).toBeNull();
    expect(validateItem({ ...item, stock: -1 })).toMatch(/estoque/);
    expect(
      validateItem({
        ...item,
        optionGroups: [{ ...item.optionGroups[0], max: 2 }],
      }),
    ).toMatch(/máximo/);
  });
  it('entrega', () => {
    expect(validateDelivery(delivery)).toBeNull();
    expect(
      validateDelivery({
        ...delivery,
        bands: [...delivery.bands, { upToKm: 2, feeCents: 1 }],
      }),
    ).toMatch(/crescentes/);
    expect(
      validateDelivery({
        ...delivery,
        zones: [...delivery.zones, { name: 'centro', km: 1 }],
      }),
    ).toMatch(/mesmo nome/);
  });
});

describe('MockPaymentGateway', () => {
  const gateway = new MockPaymentGateway();
  it('aprova por padrão e recusa o cartão final 0000', async () => {
    await expect(
      gateway.charge({ amountCents: 1, method: 'PIX' }),
    ).resolves.toMatchObject({ approved: true });
    await expect(
      gateway.charge({ amountCents: 1, method: 'CARTAO', cardLast4: '0000' }),
    ).resolves.toMatchObject({ approved: false });
  });
});

describe('validateDelivery: endereço de retirada', () => {
  const base = {
    freeShippingMinCents: 8000,
    bands: [{ upToKm: 2, feeCents: 500 }],
    zones: [],
  };
  const pickup = {
    cep: '85892-000',
    neighborhood: 'Centro',
    street: 'Avenida Brasil',
    number: '1000',
  };

  it('é opcional e aceita um endereço completo', () => {
    expect(validateDelivery(base)).toBeNull();
    expect(validateDelivery({ ...base, pickup })).toBeNull();
  });

  it('recusa rua, número ou bairro em branco', () => {
    for (const patch of [
      { street: ' ' },
      { number: '' },
      { neighborhood: '  ' },
    ])
      expect(
        validateDelivery({ ...base, pickup: { ...pickup, ...patch } }),
      ).toMatch(/retirada/);
  });
});
