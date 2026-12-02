import { http, HttpResponse } from 'msw'
import type { AdminOrder, Coupon, CouponInput, DeliverySettings, MenuItemInput, NewStaff, OpeningHour, Order, OrderStatus, Report, Role, StaffUser } from '@/lib/types'
import { db, save, uid } from './db'
import { validateHours } from './hours'
import { average } from './reviews'
import { categories, coupons, feeBands, menuItems, store, zones, type MockUser } from './seed'

// Endpoints do painel do administrador (PRD §4). Tudo exige papel ADMIN; as regras de validação
// abaixo são o que o back-end também precisa garantir (o front só ajuda com mensagens).
interface Ctx {
  guard: (request: Request, ...roles: Role[]) => { res?: Response; user?: MockUser }
  err: (status: number, message: string, error?: string) => Response
  cancelOrder: (o: Order, by: string) => void
  setStatus: (o: Order, to: Order['status'], by: string) => void
}

const day = (d: Date) => d.toISOString().slice(0, 10)
const staffView = (u: MockUser): StaffUser => ({ id: u.id, name: u.name, email: u.email, role: u.role as StaffUser['role'], active: u.active !== false })

export function adminHandlers({ guard, err, cancelOrder }: Ctx) {
  const admin = (request: Request) => guard(request, 'ADMIN')
  const adminOrder = (o: Order): AdminOrder => ({
    id: o.id, number: o.number, status: o.status, paymentStatus: o.paymentStatus, totalCents: o.totalCents, createdAt: o.createdAt,
    customerName: o.customerName, fulfillment: o.fulfillment, courierName: o.courierName, neighborhood: o.address.neighborhood, couponCode: o.couponCode, lines: o.lines,
  })

  return [
    // ---------- Relatórios (RF10) ----------
    http.get('/api/admin/reports', ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const q = new URL(request.url).searchParams
      const to = q.get('to') ?? day(new Date()), from = q.get('from') ?? day(new Date(Date.now() - 29 * 864e5))
      const t0 = new Date(`${from}T00:00:00`).getTime(), t1 = new Date(`${to}T23:59:59.999`).getTime()
      const inRange = db.orders.filter((o) => { const t = new Date(o.createdAt).getTime(); return t >= t0 && t <= t1 })
      const approved = inRange.filter((o) => o.paymentStatus === 'APROVADO') // cancelado/estornado não entra no faturamento
      const reachedPaid = inRange.filter((o) => o.history.some((h) => h.to === 'PAGO'))

      const byStatus: Report['byStatus'] = {}
      for (const o of inRange) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1
      const items = new Map<string, number>(), cp = new Map<string, { uses: number; discountCents: number }>()
      for (const o of approved) {
        for (const l of o.lines) items.set(l.itemName, (items.get(l.itemName) ?? 0) + l.quantity)
        if (o.couponCode) { const c = cp.get(o.couponCode) ?? { uses: 0, discountCents: 0 }; c.uses++; c.discountCents += o.discountCents; cp.set(o.couponCode, c) }
      }
      const revenueCents = approved.reduce((s, o) => s + o.totalCents, 0)
      const report: Report = {
        from, to, ordersCount: reachedPaid.length, revenueCents,
        avgTicketCents: approved.length ? Math.round(revenueCents / approved.length) : 0,
        byStatus,
        topItems: [...items].map(([name, quantity]) => ({ name, quantity })).sort((a, b) => b.quantity - a.quantity).slice(0, 10),
        coupons: [...cp].map(([code, v]) => ({ code, ...v })).sort((a, b) => b.uses - a.uses),
        ratings: ratingsOf(inRange),
      }
      return HttpResponse.json(report)
    }),

    // ---------- Pedidos ----------
    http.get('/api/admin/orders', ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const status = new URL(request.url).searchParams.get('status') as OrderStatus | null
      return HttpResponse.json(db.orders.filter((o) => !status || o.status === status).map(adminOrder))
    }),
    http.post('/api/admin/orders/:id/cancel', ({ request, params }) => {
      const g = admin(request); if (g.res) return g.res
      const o = db.orders.find((x) => x.id === params.id)
      if (!o) return err(404, 'Pedido não encontrado.', 'Not Found')
      // Admin cancela a qualquer momento antes de ENTREGUE, inclusive em entrega (PRD §6).
      if (o.status === 'ENTREGUE' || o.status === 'CANCELADO') return err(409, 'Este pedido já foi finalizado.', 'Conflict')
      cancelOrder(o, g.user!.name); save()
      return HttpResponse.json(adminOrder(o))
    }),

    // ---------- Cardápio e estoque (RF2/RF3) ----------
    http.get('/api/admin/menu', ({ request }) => { const g = admin(request); return g.res ?? HttpResponse.json({ categories, items: menuItems }) }),
    http.post('/api/admin/items', async ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const i = (await request.json()) as MenuItemInput
      const bad = validateItem(i); if (bad) return err(422, bad, 'Unprocessable Entity')
      const item = { ...withIds(i), id: `i${uid()}` }
      menuItems.push(item); save()
      return HttpResponse.json(item, { status: 201 })
    }),
    http.put('/api/admin/items/:id', async ({ request, params }) => {
      const g = admin(request); if (g.res) return g.res
      const idx = menuItems.findIndex((m) => m.id === params.id)
      if (idx < 0) return err(404, 'Item não encontrado.', 'Not Found')
      const i = (await request.json()) as MenuItemInput
      const bad = validateItem(i); if (bad) return err(422, bad, 'Unprocessable Entity')
      menuItems[idx] = { ...withIds(i), id: menuItems[idx].id }; save() // pedidos antigos mantêm o snapshot
      return HttpResponse.json(menuItems[idx])
    }),
    http.post('/api/admin/categories', async ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const { name } = (await request.json()) as { name: string }
      if (!name?.trim()) return err(422, 'Informe o nome da categoria.', 'Unprocessable Entity')
      if (categories.some((c) => c.name.toLowerCase() === name.trim().toLowerCase())) return err(409, 'Já existe uma categoria com esse nome.', 'Conflict')
      const c = { id: `c${uid()}`, name: name.trim() }; categories.push(c); save()
      return HttpResponse.json(c, { status: 201 })
    }),
    http.put('/api/admin/categories/:id', async ({ request, params }) => {
      const g = admin(request); if (g.res) return g.res
      const c = categories.find((x) => x.id === params.id); if (!c) return err(404, 'Categoria não encontrada.', 'Not Found')
      const { name } = (await request.json()) as { name: string }
      if (!name?.trim()) return err(422, 'Informe o nome da categoria.', 'Unprocessable Entity')
      c.name = name.trim(); save(); return HttpResponse.json(c)
    }),
    http.delete('/api/admin/categories/:id', ({ request, params }) => {
      const g = admin(request); if (g.res) return g.res
      const i = categories.findIndex((x) => x.id === params.id); if (i < 0) return err(404, 'Categoria não encontrada.', 'Not Found')
      if (menuItems.some((m) => m.categoryId === params.id)) return err(409, 'Mova ou desative os itens desta categoria antes de excluí-la.', 'Conflict')
      categories.splice(i, 1); save(); return new HttpResponse(null, { status: 204 })
    }),

    // ---------- Cupons (RF8) ----------
    http.get('/api/admin/coupons', ({ request }) => { const g = admin(request); return g.res ?? HttpResponse.json(coupons) }),
    http.post('/api/admin/coupons', async ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const c = (await request.json()) as CouponInput
      const bad = validateCoupon(c, null); if (bad) return err(bad.includes('já existe') ? 409 : 422, bad, 'Unprocessable Entity')
      const created: Coupon = { ...c, code: c.code.trim().toUpperCase(), id: `cp${uid()}`, used: 0 }
      coupons.push(created); save(); return HttpResponse.json(created, { status: 201 })
    }),
    http.put('/api/admin/coupons/:id', async ({ request, params }) => {
      const g = admin(request); if (g.res) return g.res
      const cur = coupons.find((x) => x.id === params.id); if (!cur) return err(404, 'Cupom não encontrado.', 'Not Found')
      const c = (await request.json()) as CouponInput
      const bad = validateCoupon(c, cur.id); if (bad) return err(bad.includes('já existe') ? 409 : 422, bad, 'Unprocessable Entity')
      Object.assign(cur, { ...c, code: c.code.trim().toUpperCase() }); save(); return HttpResponse.json(cur)
    }),
    http.delete('/api/admin/coupons/:id', ({ request, params }) => {
      const g = admin(request); if (g.res) return g.res
      const i = coupons.findIndex((x) => x.id === params.id); if (i < 0) return err(404, 'Cupom não encontrado.', 'Not Found')
      if (coupons[i].used > 0) return err(409, 'Este cupom já foi usado. Desative-o em vez de excluir, para manter o histórico.', 'Conflict')
      coupons.splice(i, 1); save(); return new HttpResponse(null, { status: 204 })
    }),

    // ---------- Taxa de entrega e frete grátis (RF4) ----------
    http.get('/api/admin/delivery', ({ request }) => { const g = admin(request); return g.res ?? HttpResponse.json({ freeShippingMinCents: store.freeShippingMinCents, bands: feeBands, zones, pickup: store.pickup } satisfies DeliverySettings) }),
    http.put('/api/admin/delivery', async ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const d = (await request.json()) as DeliverySettings
      if (!(d.freeShippingMinCents >= 0)) return err(422, 'O valor mínimo para frete grátis não pode ser negativo.', 'Unprocessable Entity')
      if (d.bands.some((b, i) => !(b.upToKm > 0) || !(b.feeCents >= 0) || (i > 0 && b.upToKm <= d.bands[i - 1].upToKm))) return err(422, 'As faixas devem ter distâncias crescentes e taxas sem valor negativo.', 'Unprocessable Entity')
      const names = d.zones.map((z) => z.name.trim().toLowerCase())
      if (d.zones.some((z) => !z.name.trim() || !(z.km >= 0))) return err(422, 'Todo bairro precisa de nome e distância.', 'Unprocessable Entity')
      if (new Set(names).size !== names.length) return err(422, 'Há bairros com o mesmo nome.', 'Unprocessable Entity')
      if (d.pickup && (!d.pickup.street.trim() || !d.pickup.number.trim() || !d.pickup.neighborhood.trim())) return err(422, 'Informe rua, número e bairro do endereço de retirada.', 'Unprocessable Entity')
      if (d.pickup && !/^\d{5}-?\d{3}$/.test(d.pickup.cep)) return err(422, 'CEP de retirada inválido.', 'Unprocessable Entity')
      store.freeShippingMinCents = d.freeShippingMinCents
      if (d.pickup) store.pickup = { ...d.pickup, street: d.pickup.street.trim(), number: d.pickup.number.trim(), neighborhood: d.pickup.neighborhood.trim(), complement: d.pickup.complement?.trim() || undefined, instructions: d.pickup.instructions?.trim() || undefined }
      feeBands.splice(0, feeBands.length, ...d.bands)
      zones.splice(0, zones.length, ...d.zones.map((z) => ({ ...z, id: z.id || `z${uid()}`, name: z.name.trim() })))
      save(); return HttpResponse.json({ freeShippingMinCents: store.freeShippingMinCents, bands: feeBands, zones, pickup: store.pickup } satisfies DeliverySettings)
    }),

    // ---------- Horário de funcionamento (RF2) ----------
    http.get('/api/admin/hours', ({ request }) => { const g = admin(request); return g.res ?? HttpResponse.json(store.hours) }),
    http.put('/api/admin/hours', async ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const h = (await request.json()) as OpeningHour[]
      const bad = validateHours(h); if (bad) return err(422, bad, 'Unprocessable Entity')
      store.hours = [...h].sort((a, b) => a.day - b.day); save(); return HttpResponse.json(store.hours)
    }),

    // ---------- Usuários internos (PRD §4) ----------
    http.get('/api/admin/staff', ({ request }) => { const g = admin(request); return g.res ?? HttpResponse.json(db.users.filter((u) => u.role !== 'CLIENTE').map(staffView)) }),
    http.post('/api/admin/staff', async ({ request }) => {
      const g = admin(request); if (g.res) return g.res
      const n = (await request.json()) as NewStaff
      if (!n.name?.trim() || !/^\S+@\S+\.\S+$/.test(n.email ?? '')) return err(422, 'Informe nome e um e-mail válido.', 'Unprocessable Entity')
      if ((n.password ?? '').length < 6) return err(422, 'A senha precisa ter ao menos 6 caracteres.', 'Unprocessable Entity')
      if (!['COZINHEIRO', 'ENTREGADOR', 'ADMIN'].includes(n.role)) return err(422, 'Perfil inválido.', 'Unprocessable Entity')
      if (db.users.some((u) => u.email === n.email)) return err(409, 'E-mail já cadastrado.', 'Conflict')
      const u: MockUser = { id: `u${uid()}`, name: n.name.trim(), email: n.email, phone: '', password: n.password, role: n.role, verified: true, active: true }
      db.users.push(u); save(); return HttpResponse.json(staffView(u), { status: 201 })
    }),
    http.put('/api/admin/staff/:id/active', async ({ request, params }) => {
      const g = admin(request); if (g.res) return g.res
      const u = db.users.find((x) => x.id === params.id && x.role !== 'CLIENTE'); if (!u) return err(404, 'Usuário não encontrado.', 'Not Found')
      const { active } = (await request.json()) as { active: boolean }
      if (u.id === g.user!.id && !active) return err(409, 'Você não pode desativar a própria conta.', 'Conflict')
      u.active = active; save(); return HttpResponse.json(staffView(u))
    }),
  ]
}

// Médias de avaliação (RF9): do pedido e, por entregador, só as notas COURIER dos pedidos dele.
function ratingsOf(orders: Order[]): Report['ratings'] {
  const orderRatings = orders.flatMap((o) => o.reviews.filter((r) => r.target === 'ORDER').map((r) => r.rating))
  const byCourier = new Map<string, number[]>()
  for (const o of orders) {
    const id = db.orderCourier[o.id]; if (!id) continue
    for (const r of o.reviews) if (r.target === 'COURIER') byCourier.set(id, [...(byCourier.get(id) ?? []), r.rating])
  }
  return {
    orderAvg: average(orderRatings), orderCount: orderRatings.length,
    couriers: [...byCourier].map(([id, rs]) => ({ name: db.users.find((u) => u.id === id)?.name ?? 'Entregador', avg: average(rs)!, count: rs.length })).sort((a, b) => b.avg - a.avg),
  }
}

// ---------- validações ----------
function validateItem(i: MenuItemInput): string | null {
  if (!i.name?.trim()) return 'Informe o nome do item.'
  if (!(i.priceCents >= 0)) return 'O preço não pode ser negativo.'
  if (!Number.isInteger(i.stock) || i.stock < 0) return 'O estoque deve ser um número inteiro, zero ou mais.'
  if (!categories.some((c) => c.id === i.categoryId)) return 'Escolha uma categoria válida.'
  for (const g of i.optionGroups) {
    if (!g.name.trim()) return 'Todo grupo de opções precisa de nome.'
    if (g.choices.length === 0) return `O grupo "${g.name}" precisa de ao menos uma escolha.`
    if (g.min < 0 || g.max < 1 || g.min > g.max) return `Grupo "${g.name}": o mínimo não pode passar do máximo (e o máximo é pelo menos 1).`
    if (g.max > g.choices.length) return `Grupo "${g.name}": o máximo não pode passar do número de escolhas.`
  }
  return null
}
const withIds = (i: MenuItemInput): MenuItemInput => ({
  ...i, name: i.name.trim(),
  addons: i.addons.map((a) => ({ ...a, id: a.id || `a${uid()}` })),
  optionGroups: i.optionGroups.map((g) => ({ ...g, id: g.id || `g${uid()}`, choices: g.choices.map((c) => ({ ...c, id: c.id || `o${uid()}` })) })),
})
function validateCoupon(c: CouponInput, selfId: string | null): string | null {
  if (!/^[A-Z0-9_-]{3,20}$/i.test(c.code ?? '')) return 'O código deve ter de 3 a 20 letras, números, - ou _.'
  if (coupons.some((x) => x.id !== selfId && x.code === c.code.trim().toUpperCase())) return 'Esse código já existe em outro cupom.'
  if (c.kind === 'PERCENT' && !(c.value > 0 && c.value <= 100)) return 'O percentual deve ficar entre 1 e 100.'
  if (c.kind === 'FIXED' && !(c.value >= 0)) return 'O valor do desconto não pode ser negativo.'
  if (c.expiresAt < c.startsAt) return 'A data final não pode ser anterior à inicial.'
  if (!(c.maxUses >= 1) || !(c.maxUsesPerCustomer >= 1)) return 'Os limites de uso devem ser de pelo menos 1.'
  return null
}
