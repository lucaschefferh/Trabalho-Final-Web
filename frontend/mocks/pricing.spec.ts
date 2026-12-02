import { describe, expect, it } from 'vitest'
import type { OrderLineInput } from '@/lib/types'
import { quote, RuleError } from './pricing'
import { coupons, store } from './seed'

const burger = (qty = 1, extra: Partial<OrderLineInput> = {}): OrderLineInput =>
  ({ itemId: 'i1', quantity: qty, choiceIds: ['o2'], addonIds: [], removedIngredients: [], ...extra }) // X-Burger R$ 28,00

describe('regras de preço (contrato para o back-end)', () => {
  it('taxa por faixa de distância', () => {
    expect(quote([burger()], 'Centro').deliveryFeeCents).toBe(500) // 2 km
    expect(quote([burger()], 'São Luiz').deliveryFeeCents).toBe(800) // 2,5 km
    expect(quote([burger()], 'Balneário').deliveryFeeCents).toBe(1200) // 7 km
  })
  it('rejeita endereço fora das faixas', () => {
    expect(() => quote([burger()], 'Distrito de São Clemente')).toThrow(/Não entregamos/)
  })
  it('soma adicionais e opções pagas no preço da unidade', () => {
    const q = quote([burger(2, { addonIds: ['a1'] })], 'Centro') // (2800+400)*2
    expect(q.subtotalCents).toBe(6400)
  })
  it('frete grátis a partir de R$ 80 após o desconto', () => {
    expect(quote([burger(3)], 'Centro').freeShipping).toBe(true) // 8400
    // 8400 com 10% (cap 1500) = 7560 < 8000: perde o frete grátis
    expect(quote([burger(3)], 'Centro', 'BEMVINDO10').freeShipping).toBe(false)
  })
  it('percentual respeita o teto e incide só nos itens', () => {
    const q = quote([burger(5)], 'Centro', 'BEMVINDO10') // 14000 -> 10% = 1400
    expect(q.discountCents).toBe(1400)
    expect(q.totalCents).toBe(14000 - 1400) // frete grátis, total = itens - desconto
  })
  it('cupom de frete grátis zera a taxa', () => {
    expect(quote([burger(2)], 'Centro', 'FRETEGRATIS').deliveryFeeCents).toBe(0) // 5600 >= mínimo 4000
  })
  it('cupom expirado ainda é aceito e aplica o desconto', () => {
    expect(quote([burger()], 'Centro', 'EXPIRADO').discountCents).toBe(500)
  })
  it('recusa cupom inexistente ou abaixo do mínimo', () => {
    expect(() => quote([burger()], 'Centro', 'NAOEXISTE')).toThrow(/inválido/)
    expect(() => quote([{ ...burger(), itemId: 'i5', choiceIds: ['o8'] }], 'Centro', 'BEMVINDO10')).toThrow(RuleError) // R$ 6 < mínimo
  })
  it('desconto nunca deixa o total dos itens negativo', () => {
    coupons.push({ id: 'g', code: 'GIGANTE', kind: 'FIXED', value: 99999, minOrderCents: 0, freeShipping: false, startsAt: '2020-01-01', expiresAt: '2030-01-01', maxUses: 1, maxUsesPerCustomer: 1, used: 0, active: true })
    const q = quote([burger()], 'Centro', 'GIGANTE')
    expect(q.discountCents).toBe(2800)
    expect(q.totalCents).toBe(500) // só a taxa de entrega; itens zerados, nunca negativo
    coupons.pop()
  })
  it('exige opções obrigatórias e respeita estoque', () => {
    expect(() => quote([burger(1, { choiceIds: [] })], 'Centro')).toThrow(/Escolha/)
    expect(() => quote([{ itemId: 'i4', quantity: 1, choiceIds: ['o4'], addonIds: [], removedIngredients: [] }], 'Centro')).toThrow(/esgotado/)
  })

  it('cupom desativado, ainda não vigente ou já usado o máximo por cliente é recusado', () => {
    const base = { kind: 'FIXED' as const, value: 100, minOrderCents: 0, freeShipping: false, expiresAt: '2030-12-31', maxUses: 100, used: 0 }
    coupons.push({ ...base, id: 'x1', code: 'OFF', startsAt: '2020-01-01', maxUsesPerCustomer: 2, active: false })
    coupons.push({ ...base, id: 'x2', code: 'FUTURO', startsAt: '2029-01-01', maxUsesPerCustomer: 2, active: true })
    coupons.push({ ...base, id: 'x3', code: 'DUASVEZES', startsAt: '2020-01-01', maxUsesPerCustomer: 2, active: true })
    expect(() => quote([burger()], 'Centro', 'OFF')).toThrow(/inválido/)
    expect(() => quote([burger()], 'Centro', 'FUTURO')).toThrow(/ainda não/)
    expect(quote([burger()], 'Centro', 'DUASVEZES', { couponUsesByCustomer: 1 }).discountCents).toBe(100)
    expect(() => quote([burger()], 'Centro', 'DUASVEZES', { couponUsesByCustomer: 2 })).toThrow(/máximo de vezes/)
    coupons.splice(coupons.length - 3, 3)
  })
  it('a data final do cupom não bloqueia o uso', () => {
    const c = coupons.find((x) => x.code === 'DESC5')!
    const antes = c.expiresAt; c.expiresAt = '2026-11-26'
    for (const now of ['2026-11-26T23:00:00', '2026-11-27T00:30:00', '2027-06-01T12:00:00'])
      expect(() => quote([burger()], 'Centro', 'DESC5', { now: new Date(now) })).not.toThrow()
    c.expiresAt = antes
  })
  it('limite de frete grátis vem da configuração editável (store)', () => {
    const antes = store.freeShippingMinCents; store.freeShippingMinCents = 1000
    expect(quote([burger()], 'Centro').freeShipping).toBe(true) // R$ 28 >= R$ 10
    store.freeShippingMinCents = antes
  })
})

describe('retirada na loja (mesmos casos do back-end)', () => {
  const pickup = { fulfillment: 'RETIRADA' as const }
  it('não cobra frete: o total é itens menos desconto', () => {
    const entrega = quote([burger()], 'Centro')
    const retirada = quote([burger()], 'Centro', undefined, pickup)
    expect(retirada).toMatchObject({ fulfillment: 'RETIRADA', deliveryFeeCents: 0, freeShipping: false, totalCents: retirada.subtotalCents })
    expect(entrega.deliveryFeeCents).toBeGreaterThan(0)
    expect(retirada.totalCents).toBe(entrega.totalCents - entrega.deliveryFeeCents)
  })
  it('não exige bairro atendido', () => {
    for (const bairro of ['Distrito de São Clemente', '', 'Inexistente']) expect(() => quote([burger()], bairro, undefined, pickup)).not.toThrow()
    expect(() => quote([burger()], 'Inexistente')).toThrow(/Não entregamos/)
  })
  it('cupom de desconto vale; o de frete grátis não tem efeito na retirada', () => {
    const desconto = quote([burger()], 'Centro', 'DESC5', pickup)
    expect(desconto.discountCents).toBe(500)
    expect(desconto.totalCents).toBe(desconto.subtotalCents - 500)
    const frete = quote([burger(2)], 'Centro', 'FRETEGRATIS', pickup)
    expect(frete).toMatchObject({ freeShipping: false, deliveryFeeCents: 0 })
  })
  it('sem informar a forma, o pedido é entrega', () => {
    expect(quote([burger()], 'Centro').fulfillment).toBe('ENTREGA')
  })
})

