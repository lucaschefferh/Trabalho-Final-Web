import { RuleError } from '../../src/errors/rule-error.js';
import type { Fulfillment, OrderLineInput } from '../../src/types/contract.js';
import * as data from '../../src/database/seed-data.js';
import {
  type Catalog,
  type CouponRule,
  quote as quoteWith,
} from '../../src/rules/pricing.rules.js';

// Os mesmos casos de frontend/mocks/pricing.spec.ts: é o contrato.
const catalog = (patch: Partial<Catalog> = {}): Catalog => ({
  items: data.menuItems,
  coupons: data.coupons,
  zones: data.zones,
  bands: data.feeBands,
  freeShippingMinCents: data.freeShippingMinCents,
  ...patch,
});
const quote = (
  lines: OrderLineInput[],
  neighborhood: string,
  code?: string,
  ctx?: {
    couponUsesByCustomer?: number;
    now?: Date;
    fulfillment?: Fulfillment;
  },
  patch?: Partial<Catalog>,
) => quoteWith(catalog(patch), lines, neighborhood, code, ctx);

const burger = (
  qty = 1,
  extra: Partial<OrderLineInput> = {},
): OrderLineInput => ({
  itemId: 'i1',
  quantity: qty,
  choiceIds: ['o2'],
  addonIds: [],
  removedIngredients: [],
  ...extra,
}); // R$ 28,00
const coupon = (patch: Partial<CouponRule>): CouponRule => ({
  code: 'X',
  kind: 'FIXED',
  value: 100,
  minOrderCents: 0,
  freeShipping: false,
  startsAt: '2020-01-01',
  expiresAt: '2030-12-31',
  maxUses: 100,
  maxUsesPerCustomer: 2,
  used: 0,
  active: true,
  ...patch,
});

describe('regras de preço (contrato)', () => {
  it('taxa por faixa de distância', () => {
    expect(quote([burger()], 'Centro').deliveryFeeCents).toBe(500);
    expect(quote([burger()], 'São Luiz').deliveryFeeCents).toBe(800);
    expect(quote([burger()], 'Balneário').deliveryFeeCents).toBe(1200);
  });
  it('rejeita endereço fora das faixas', () => {
    expect(() => quote([burger()], 'Distrito de São Clemente')).toThrow(
      /Não entregamos/,
    );
  });
  it('soma adicionais e opções pagas no preço da unidade', () => {
    expect(
      quote([burger(2, { addonIds: ['a1'] })], 'Centro').subtotalCents,
    ).toBe(6400);
  });
  it('frete grátis a partir de R$ 80 após o desconto', () => {
    expect(quote([burger(3)], 'Centro').freeShipping).toBe(true);
    expect(quote([burger(3)], 'Centro', 'BEMVINDO10').freeShipping).toBe(false);
  });
  it('percentual respeita o teto e incide só nos itens', () => {
    const q = quote([burger(5)], 'Centro', 'BEMVINDO10');
    expect(q.discountCents).toBe(1400);
    expect(q.totalCents).toBe(14000 - 1400);
    expect(quote([burger(10)], 'Centro', 'BEMVINDO10').discountCents).toBe(
      1500,
    ); // teto
  });
  it('cupom de frete grátis zera a taxa', () => {
    expect(quote([burger(2)], 'Centro', 'FRETEGRATIS').deliveryFeeCents).toBe(
      0,
    );
  });
  it('cupom expirado ainda é aceito e aplica o desconto', () => {
    expect(quote([burger()], 'Centro', 'EXPIRADO').discountCents).toBe(500);
  });
  it('recusa cupom inexistente ou abaixo do mínimo', () => {
    expect(() => quote([burger()], 'Centro', 'NAOEXISTE')).toThrow(/inválido/);
    expect(() =>
      quote(
        [{ ...burger(), itemId: 'i5', choiceIds: ['o8'] }],
        'Centro',
        'BEMVINDO10',
      ),
    ).toThrow(RuleError);
  });
  it('desconto nunca deixa o total dos itens negativo', () => {
    const q = quote([burger()], 'Centro', 'X', undefined, {
      coupons: [coupon({ value: 99999 })],
    });
    expect(q.discountCents).toBe(2800);
    expect(q.totalCents).toBe(500);
  });
  it('exige opções obrigatórias e respeita estoque', () => {
    expect(() => quote([burger(1, { choiceIds: [] })], 'Centro')).toThrow(
      /Escolha/,
    );
    expect(() =>
      quote(
        [
          {
            itemId: 'i4',
            quantity: 1,
            choiceIds: ['o4'],
            addonIds: [],
            removedIngredients: [],
          },
        ],
        'Centro',
      ),
    ).toThrow(/esgotado/);
  });
  it('soma o estoque quando o mesmo item aparece em várias linhas', () => {
    expect(() => quote([burger(15), burger(6)], 'Centro')).toThrow(/esgotado/); // estoque 20
  });
  it('recusa opção, adicional ou ingrediente que não é do item', () => {
    expect(() => quote([burger(1, { addonIds: ['a5'] })], 'Centro')).toThrow(
      /mudaram/,
    );
    expect(() =>
      quote([burger(1, { choiceIds: ['o2', 'o5'] })], 'Centro'),
    ).toThrow(/mudaram/);
    expect(() =>
      quote([burger(1, { removedIngredients: ['Carne'] })], 'Centro'),
    ).toThrow(/mudaram/);
  });
  it('cupom desativado, ainda não vigente ou já usado o máximo por cliente é recusado', () => {
    const patch = {
      coupons: [
        coupon({ code: 'OFF', active: false }),
        coupon({ code: 'FUTURO', startsAt: '2029-01-01' }),
        coupon({ code: 'DUASVEZES' }),
        coupon({ code: 'ACABOU', maxUses: 1, used: 1 }),
      ],
    };
    expect(() => quote([burger()], 'Centro', 'OFF', {}, patch)).toThrow(
      /inválido/,
    );
    expect(() => quote([burger()], 'Centro', 'FUTURO', {}, patch)).toThrow(
      /ainda não/,
    );
    expect(() => quote([burger()], 'Centro', 'ACABOU', {}, patch)).toThrow(
      /esgotado/,
    );
    expect(
      quote(
        [burger()],
        'Centro',
        'duasvezes',
        { couponUsesByCustomer: 1 },
        patch,
      ).discountCents,
    ).toBe(100);
    expect(() =>
      quote(
        [burger()],
        'Centro',
        'DUASVEZES',
        { couponUsesByCustomer: 2 },
        patch,
      ),
    ).toThrow(/máximo de vezes/);
  });
  it('a data final do cupom não bloqueia o uso, mas a inicial continua valendo', () => {
    const vencido = {
      coupons: [coupon({ startsAt: '2026-11-01', expiresAt: '2026-11-26' })],
    };
    const day = (d: string) => ({ now: new Date(`${d}T12:00:00-03:00`) });
    for (const d of ['2026-11-26', '2026-11-27', '2027-06-01'])
      expect(() =>
        quote([burger()], 'Centro', 'X', day(d), vencido),
      ).not.toThrow();
    expect(() =>
      quote([burger()], 'Centro', 'X', day('2026-10-31'), vencido),
    ).toThrow(/ainda não/);
  });
  it('limite de frete grátis vem da configuração', () => {
    expect(
      quote([burger()], 'Centro', undefined, {}, { freeShippingMinCents: 1000 })
        .freeShipping,
    ).toBe(true);
  });
});

describe('retirada na loja', () => {
  const pickup = { fulfillment: 'RETIRADA' as const };

  it('não cobra frete: o total é itens menos desconto', () => {
    const entrega = quote([burger()], 'Centro');
    const retirada = quote([burger()], 'Centro', undefined, pickup);
    expect(retirada).toMatchObject({
      fulfillment: 'RETIRADA',
      deliveryFeeCents: 0,
      freeShipping: false,
      totalCents: retirada.subtotalCents,
    });
    expect(entrega.deliveryFeeCents).toBeGreaterThan(0);
    expect(retirada.totalCents).toBe(
      entrega.totalCents - entrega.deliveryFeeCents,
    );
  });

  it('não exige bairro atendido (nem bairro nenhum)', () => {
    for (const bairro of ['Distrito de São Clemente', '', 'Inexistente'])
      expect(() => quote([burger()], bairro, undefined, pickup)).not.toThrow();
    expect(() => quote([burger()], 'Inexistente')).toThrow(/Não entregamos/);
  });

  it('cupom de desconto continua valendo; o benefício de frete grátis não tem efeito', () => {
    const comDesconto = quote([burger()], 'Centro', 'DESC5', pickup);
    expect(comDesconto.discountCents).toBe(500);
    expect(comDesconto.totalCents).toBe(comDesconto.subtotalCents - 500);
    const freteGratis = {
      coupons: [coupon({ code: 'FG', value: 0, freeShipping: true })],
    };
    const q = quote(
      [burger()],
      'Centro',
      'FG',
      { fulfillment: 'RETIRADA' },
      freteGratis,
    );
    expect(q).toMatchObject({ freeShipping: false, deliveryFeeCents: 0 });
  });

  it('sem informar a forma, o pedido é entrega', () => {
    expect(quote([burger()], 'Centro').fulfillment).toBe('ENTREGA');
  });
});
