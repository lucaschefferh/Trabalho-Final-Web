import type { Fulfillment, MenuItem, OrderLineInput, Quote } from '@/lib/types'
import { coupons, feeBands, menuItems, store, zones } from './seed'

export class RuleError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export function unitPrice(item: MenuItem, line: OrderLineInput): number {
  const choices = item.optionGroups.flatMap((g) => g.choices).filter((c) => line.choiceIds.includes(c.id))
  const addons = item.addons.filter((a) => line.addonIds.includes(a.id))
  return item.priceCents + choices.reduce((s, c) => s + c.priceCents, 0) + addons.reduce((s, a) => s + a.priceCents, 0)
}

export function validateLine(item: MenuItem | undefined, line: OrderLineInput): MenuItem {
  if (!item || !item.active) throw new RuleError(404, 'Item não encontrado.')
  if (item.stock < line.quantity) throw new RuleError(409, `"${item.name}" esgotado.`)
  for (const g of item.optionGroups) {
    const n = g.choices.filter((c) => line.choiceIds.includes(c.id)).length
    if (n < g.min || n > g.max) throw new RuleError(422, `Escolha ${g.min === g.max ? g.min : `${g.min} a ${g.max}`} opção(ões) em "${g.name}" (${item.name}).`)
  }
  return item
}

// Regras do PRD: desconto só sobre itens; frete grátis medido após o desconto; um cupom por pedido.
export function quote(lines: OrderLineInput[], neighborhood: string, couponCode?: string, ctx: { couponUsesByCustomer?: number; now?: Date; fulfillment?: Fulfillment } = {}): Quote {
  if (lines.length === 0) throw new RuleError(422, 'Carrinho vazio.')
  const subtotal = lines.reduce((s, l) => {
    const item = validateLine(menuItems.find((m) => m.id === l.itemId), l)
    return s + unitPrice(item, l) * l.quantity
  }, 0)

  let discount = 0
  let couponFreeShipping = false
  let appliedCode: string | undefined
  if (couponCode) {
    const c = coupons.find((x) => x.code === couponCode.trim().toUpperCase())
    const now = ctx.now ?? new Date()
    if (!c || !c.active) throw new RuleError(422, 'Cupom inválido.')
    if (now < new Date(`${c.startsAt}T00:00:00`)) throw new RuleError(422, 'Este cupom ainda não está valendo.')
    // A data final é só informativa: cupom vencido ainda pode ser usado (mesma regra do back-end).
    if (c.used >= c.maxUses) throw new RuleError(422, 'Cupom esgotado.')
    if ((ctx.couponUsesByCustomer ?? 0) >= c.maxUsesPerCustomer) throw new RuleError(422, 'Você já usou este cupom o número máximo de vezes.')
    if (subtotal < c.minOrderCents) throw new RuleError(422, `Pedido mínimo de R$ ${(c.minOrderCents / 100).toFixed(2).replace('.', ',')} para este cupom.`)
    discount = c.kind === 'PERCENT' ? Math.min(Math.floor((subtotal * c.value) / 100), c.capCents ?? Infinity) : c.value
    discount = Math.min(discount, subtotal) // nunca total negativo
    couponFreeShipping = c.freeShipping
    appliedCode = c.code
  }

  // Retirada na loja: sem frete, sem zona de entrega e sem benefício de frete grátis (não há o que abater).
  if (ctx.fulfillment === 'RETIRADA')
    return { fulfillment: 'RETIRADA', subtotalCents: subtotal, discountCents: discount, deliveryFeeCents: 0, freeShipping: false, totalCents: subtotal - discount, couponCode: appliedCode }

  const zone = zones.find((z) => z.name === neighborhood)
  const band = zone && feeBands.find((b) => zone.km <= b.upToKm)
  if (!zone || !band) throw new RuleError(422, 'Não entregamos neste endereço.')
  const freeShipping = couponFreeShipping || subtotal - discount >= store.freeShippingMinCents
  const deliveryFeeCents = freeShipping ? 0 : band.feeCents

  return { fulfillment: 'ENTREGA', subtotalCents: subtotal, discountCents: discount, deliveryFeeCents, freeShipping, totalCents: subtotal - discount + deliveryFeeCents, couponCode: appliedCode }
}
