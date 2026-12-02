import { http, HttpResponse, sse } from 'msw'
import type { Address, DeliveryOrder, Fulfillment, KitchenHistoryOrder, KitchenOrder, LoginResponse, Order, OrderLineInput, PaymentMethod, QuoteInput, RegisterInput, ReviewInput, Role, User } from '@/lib/types'
import { bus, db, getRefreshUser, publish, save, setRefreshUser, uid } from './db'
import { quote, RuleError, unitPrice, validateLine } from './pricing'
import { adminHandlers } from './admin'
import { isOpenAt, nextOpeningText } from './hours'
import { validateReview } from './reviews'
import { categories, coupons, feeBands, menuItems, store, zones, type MockUser } from './seed'

const MOCK_CODE = '123456'
const err = (status: number, message: string, error = 'Error') => HttpResponse.json({ statusCode: status, message, error }, { status })
const toUser = (u: MockUser): User => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role as Role })
const sign = (u: MockUser): LoginResponse => ({ accessToken: `mock.${u.id}`, user: toUser(u) })

function authUser(request: Request): MockUser | null {
  const url = new URL(request.url)
  const h = request.headers.get('Authorization')?.replace('Bearer ', '') ?? url.searchParams.get('access_token') ?? ''
  const id = h.startsWith('mock.') ? h.slice(5) : null
  return db.users.find((u) => u.id === id) ?? null
}
const guard = (request: Request, ...roles: Role[]) => {
  const u = authUser(request)
  if (!u) return { res: err(401, 'Não autenticado.', 'Unauthorized') }
  if (roles.length && !roles.includes(u.role)) return { res: err(403, 'Sem permissão.', 'Forbidden') }
  return { user: u }
}

const setStatus = (o: Order, to: Order['status'], by: string) => {
  o.history.push({ from: o.status, to, at: new Date().toISOString(), by })
  o.status = to
  const evt = { orderId: o.id, status: to }
  publish('order.status', evt, db.orderOwner[o.id]) // cliente
  publish('order.status', evt, 'COZINHEIRO') // telas da equipe se atualizam sozinhas
  publish('order.status', evt, 'ENTREGADOR')
  publish('order.status', evt, 'ADMIN')
}

// Cancelamento com devolução de estoque, cupom e estorno (PRD §6). Pedido ainda não pago não tem nada a devolver.
const cancelOrder = (o: Order, by: string) => {
  if (o.status !== 'AGUARDANDO_PAGAMENTO') {
    for (const l of o.lines) { const it = menuItems.find((m) => m.id === l.itemId); if (it) it.stock += l.quantity }
    const c = coupons.find((x) => x.code === o.couponCode); if (c) c.used--
    o.paymentStatus = 'ESTORNADO'
  }
  setStatus(o, 'CANCELADO', by)
}
const couponUses = (userId: string, code?: string) =>
  code ? db.orders.filter((o) => db.orderOwner[o.id] === userId && o.couponCode === code.trim().toUpperCase() && o.paymentStatus === 'APROVADO').length : 0
const paidAt = (o: Order) => o.history.find((h) => h.to === 'PAGO')?.at ?? o.createdAt
// Telefone do cliente só para entrega em andamento (o pedido não o guarda, só o usuário).
const customerPhone = (o: Order) => {
  const phone = o.status === 'SAIU_PARA_ENTREGA' ? db.users.find((u) => u.id === db.orderOwner[o.id])?.phone : undefined
  return phone ? { customerPhone: phone } : {}
}
const enteredAt = (o: Order, st: Order['status']) => [...o.history].reverse().find((h) => h.to === st)?.at ?? o.createdAt

// Entrega: o endereço precisa ser do cliente. Retirada: o "endereço" do pedido é o da loja (sem id).
const deliveryTarget = (b: QuoteInput, userId: string): { fulfillment: Fulfillment; address: Address } | null => {
  if (b.fulfillment === 'RETIRADA') return { fulfillment: 'RETIRADA', address: { id: '', ...store.pickup } }
  const address = b.addressId ? db.addresses[userId]?.find((a) => a.id === b.addressId) : undefined
  return address ? { fulfillment: 'ENTREGA', address } : null
}
// Visão da fila de entregas: tudo sobre o pedido, mas do cliente só o bairro (o resto vem depois de aceitar).
const deliveryView = (o: Order): DeliveryOrder => ({
  id: o.id, number: o.number, status: o.status, lines: o.lines, history: o.history,
  subtotalCents: o.subtotalCents, discountCents: o.discountCents, deliveryFeeCents: o.deliveryFeeCents, freeShipping: o.freeShipping,
  totalCents: o.totalCents, couponCode: o.couponCode, paymentMethod: db.orderPayment[o.id], paidAt: paidAt(o),
  neighborhood: o.address.neighborhood, readyAt: enteredAt(o, 'PRONTO'),
})
// Entrega aceita: o entregador atribuído também vê endereço, primeiro nome e (em andamento) o telefone.
const assignedView = (o: Order): DeliveryOrder => ({ ...deliveryView(o), address: o.address, customerName: o.customerName, ...customerPhone(o) })

// Pedido AGUARDANDO_PAGAMENTO com mais de 15 min é cancelado (PRD §6) — verificado a cada leitura no mock.
const expire = () => {
  const now = Date.now()
  for (const o of db.orders) if (o.status === 'AGUARDANDO_PAGAMENTO' && o.expiresAt && new Date(o.expiresAt).getTime() < now) setStatus(o, 'CANCELADO', 'Sistema')
}

export const handlers = [
  ...adminHandlers({ guard, err, cancelOrder, setStatus }),
  http.get('/api/health', () => HttpResponse.json({ status: 'ok' })),

  // ---------- Auth ----------
  http.post('/api/auth/register', async ({ request }) => {
    const b = (await request.json()) as RegisterInput
    if (db.users.some((u) => u.email === b.email)) return err(409, 'E-mail já cadastrado.', 'Conflict')
    if (!b.consent) return err(422, 'É necessário aceitar os termos.', 'Unprocessable Entity')
    const u: MockUser = { id: `u${uid()}`, name: b.name, email: b.email, phone: b.phone, password: b.password, role: 'CLIENTE', verified: false }
    db.users.push(u)
    db.addresses[u.id] = [{ ...b.address, id: `ad${uid()}` }]
    save()
    // Sem e-mail real, o mock aceita sempre o mesmo código.
    return HttpResponse.json({ message: 'Enviamos um e-mail de confirmação.', confirmCode: MOCK_CODE }, { status: 201 })
  }),
  http.post('/api/auth/confirm-email', async ({ request }) => {
    const { email, code } = (await request.json()) as { email: string; code: string }
    const u = db.users.find((x) => x.email === email && !x.verified)
    if (!u || code !== MOCK_CODE) return err(400, 'Código inválido ou expirado.', 'Bad Request')
    u.verified = true; save()
    return HttpResponse.json({ message: 'E-mail confirmado.' })
  }),
  http.post('/api/auth/resend-confirmation', () => HttpResponse.json({ message: 'Se o e-mail existir, enviamos um novo código.' })),
  http.post('/api/auth/login', async ({ request }) => {
    const { email, password } = (await request.json()) as { email: string; password: string }
    const u = db.users.find((x) => x.email === email && x.password === password)
    if (!u) return err(401, 'E-mail ou senha inválidos.', 'Unauthorized')
    if (!u.verified) return err(403, 'EMAIL_NAO_CONFIRMADO', 'Forbidden')
    if (u.active === false) return err(403, 'Conta desativada. Fale com a administração.', 'Forbidden')
    setRefreshUser(u.id)
    return HttpResponse.json(sign(u))
  }),
  http.post('/api/auth/refresh', () => {
    const u = db.users.find((x) => x.id === getRefreshUser())
    return u ? HttpResponse.json(sign(u)) : err(401, 'Sessão expirada.', 'Unauthorized')
  }),
  http.post('/api/auth/logout', () => { setRefreshUser(null); return new HttpResponse(null, { status: 204 }) }),
  http.post('/api/auth/forgot-password', async ({ request }) => {
    const { email } = (await request.json()) as { email: string }
    // Mesma resposta exista ou não o e-mail (PRD RF1).
    console.info('[mock] link de recuperação: /redefinir-senha?token=mock-' + email)
    return HttpResponse.json({ message: 'Se o e-mail existir, enviamos um link de recuperação.' })
  }),
  http.post('/api/auth/reset-password', async ({ request }) => {
    const { token, password } = (await request.json()) as { token: string; password: string }
    const u = db.users.find((x) => `mock-${x.email}` === token)
    if (!u) return err(400, 'Link inválido ou expirado.', 'Bad Request')
    u.password = password; save()
    return HttpResponse.json({ message: 'Senha redefinida.' })
  }),

  // ---------- Perfil ----------
  http.get('/api/me', ({ request }) => { const g = guard(request); return g.res ?? HttpResponse.json(toUser(g.user!)) }),
  http.patch('/api/me', async ({ request }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const b = (await request.json()) as { name?: string; phone?: string }
    if (b.name !== undefined) g.user!.name = b.name.trim()
    if (b.phone !== undefined) g.user!.phone = b.phone
    save()
    return HttpResponse.json(toUser(g.user!))
  }),
  http.put('/api/me/password', async ({ request }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const b = (await request.json()) as { currentPassword: string; newPassword: string }
    if (b.currentPassword !== g.user!.password) return err(400, 'Senha atual incorreta.', 'Bad Request')
    if (b.newPassword === b.currentPassword) return err(400, 'A nova senha precisa ser diferente da atual.', 'Bad Request')
    g.user!.password = b.newPassword; save()
    return new HttpResponse(null, { status: 204 })
  }),
  http.delete('/api/me', ({ request }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const active = db.orders.some((o) => db.orderOwner[o.id] === g.user!.id && !['ENTREGUE', 'CANCELADO'].includes(o.status))
    if (active) return err(409, 'Você tem um pedido em andamento. Conclua-o antes de excluir a conta.', 'Conflict')
    db.users = db.users.filter((u) => u.id !== g.user!.id); setRefreshUser(null); save()
    return new HttpResponse(null, { status: 204 })
  }),
  http.get('/api/me/addresses', ({ request }) => { const g = guard(request); return g.res ?? HttpResponse.json(db.addresses[g.user!.id] ?? []) }),
  http.post('/api/me/addresses', async ({ request }) => {
    const g = guard(request); if (g.res) return g.res
    const a: Address = { ...((await request.json()) as Omit<Address, 'id'>), id: `ad${uid()}` }
    ;(db.addresses[g.user!.id] ??= []).push(a); save()
    return HttpResponse.json(a, { status: 201 })
  }),
  http.put('/api/me/addresses/:id', async ({ request, params }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const list = db.addresses[g.user!.id] ?? []
    const i = list.findIndex((a) => a.id === params.id)
    if (i < 0) return err(404, 'Endereço não encontrado.', 'Not Found')
    list[i] = { ...((await request.json()) as Omit<Address, 'id'>), id: list[i].id }; save()
    return HttpResponse.json(list[i])
  }),
  http.delete('/api/me/addresses/:id', ({ request, params }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const list = db.addresses[g.user!.id] ?? []
    if (!list.some((a) => a.id === params.id)) return err(404, 'Endereço não encontrado.', 'Not Found')
    db.addresses[g.user!.id] = list.filter((a) => a.id !== params.id); save()
    return new HttpResponse(null, { status: 204 })
  }),

  // ---------- Loja ----------
  http.get('/api/menu', () => HttpResponse.json({ categories, items: menuItems })),
  http.get('/api/store/status', () => {
    const open = isOpenAt(store.hours, new Date())
    return HttpResponse.json({
      open, message: open ? undefined : (nextOpeningText(store.hours, new Date()) ?? 'Fechado no momento.'),
      freeShippingMinCents: store.freeShippingMinCents, minDeliveryFeeCents: feeBands.length ? Math.min(...feeBands.map((b) => b.feeCents)) : 0, pickup: store.pickup,
    })
  }),
  http.get('/api/delivery/neighborhoods', () => HttpResponse.json(zones.map((z) => ({ name: z.name, cepPrefix: z.cepPrefix })))),

  // ---------- Pedidos ----------
  http.post('/api/orders/quote', async ({ request }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const b = (await request.json()) as QuoteInput
    const target = deliveryTarget(b, g.user!.id)
    if (!target) return err(422, 'Endereço inválido.', 'Unprocessable Entity')
    try { return HttpResponse.json(quote(b.lines, target.address.neighborhood, b.couponCode, { couponUsesByCustomer: couponUses(g.user!.id, b.couponCode), fulfillment: target.fulfillment })) }
    catch (e) { if (e instanceof RuleError) return err(e.status, e.message); throw e }
  }),
  http.post('/api/orders', async ({ request }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const b = (await request.json()) as QuoteInput
    const target = deliveryTarget(b, g.user!.id)
    if (!target) return err(422, 'Endereço inválido.', 'Unprocessable Entity')
    try {
      // PRD RF2: fora do horário o pedido não pode ser criado (o cardápio continua visível).
      if (!isOpenAt(store.hours, new Date())) return err(409, `Loja fechada. ${nextOpeningText(store.hours, new Date()) ?? ''}`.trim(), 'Conflict')
      const q = quote(b.lines, target.address.neighborhood, b.couponCode, { couponUsesByCustomer: couponUses(g.user!.id, b.couponCode), fulfillment: target.fulfillment })
      const now = new Date()
      const order: Order = {
        ...q, id: `o${uid()}`, customerName: g.user!.name.split(' ')[0], reviews: [], number: db.nextOrderNumber++, status: 'AGUARDANDO_PAGAMENTO', paymentStatus: 'PENDENTE',
        address: target.address, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 15 * 60_000).toISOString(),
        history: [{ from: null, to: 'AGUARDANDO_PAGAMENTO', at: now.toISOString(), by: g.user!.name }],
        lines: b.lines.map((l: OrderLineInput) => {
          const item = validateLine(menuItems.find((m) => m.id === l.itemId), l)
          return {
            itemId: item.id, choiceIds: l.choiceIds, addonIds: l.addonIds,
            itemName: item.name, imageUrl: item.imageUrl, quantity: l.quantity, unitPriceCents: unitPrice(item, l),
            choices: item.optionGroups.flatMap((x) => x.choices).filter((c) => l.choiceIds.includes(c.id)).map((c) => c.name),
            addons: item.addons.filter((a) => l.addonIds.includes(a.id)).map((a) => a.name),
            removedIngredients: l.removedIngredients, note: l.note,
          }
        }),
      }
      db.orders.unshift(order); db.orderOwner[order.id] = g.user!.id; save()
      return HttpResponse.json(order, { status: 201 })
    } catch (e) { if (e instanceof RuleError) return err(e.status, e.message); throw e }
  }),
  http.post('/api/orders/:id/pay', async ({ request, params }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const o = db.orders.find((x) => x.id === params.id && db.orderOwner[x.id] === g.user!.id)
    if (!o) return err(404, 'Pedido não encontrado.', 'Not Found')
    expire()
    if (o.status !== 'AGUARDANDO_PAGAMENTO') return err(409, 'Este pedido não aceita mais pagamento.', 'Conflict')
    const { method, cardLast4 } = (await request.json()) as { method: string; cardLast4?: string }
    if (method === 'CARTAO' && cardLast4 === '0000') { o.paymentStatus = 'RECUSADO'; save(); return err(402, 'Pagamento recusado. Tente novamente.', 'Payment Required') }
    // Estoque baixa ao pagar (PRD RF2)
    for (const l of o.lines) {
      const item = menuItems.find((m) => m.id === l.itemId)
      if (!item || item.stock < l.quantity) return err(409, `"${l.itemName}" esgotado.`, 'Conflict')
    }
    for (const l of o.lines) menuItems.find((m) => m.id === l.itemId)!.stock -= l.quantity
    if (o.couponCode) { const c = coupons.find((x) => x.code === o.couponCode); if (c) c.used++ }
    o.paymentStatus = 'APROVADO'; o.expiresAt = undefined; db.orderPayment[o.id] = method as PaymentMethod
    setStatus(o, 'PAGO', 'Sistema'); save()
    publish('order.new', { orderId: o.id }, 'COZINHEIRO')
    publish('order.new', { orderId: o.id }, 'ADMIN')
    return HttpResponse.json(o)
  }),
  http.post('/api/orders/:id/cancel', ({ request, params }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const o = db.orders.find((x) => x.id === params.id && db.orderOwner[x.id] === g.user!.id)
    if (!o) return err(404, 'Pedido não encontrado.', 'Not Found')
    if (!['AGUARDANDO_PAGAMENTO', 'PAGO'].includes(o.status)) return err(409, 'O preparo já começou; não é possível cancelar.', 'Conflict')
    cancelOrder(o, g.user!.name); save()
    return HttpResponse.json(o)
  }),
  // RF9: avaliar pedido e entregador depois da entrega
  http.post('/api/orders/:id/reviews', async ({ request, params }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    const o = db.orders.find((x) => x.id === params.id && db.orderOwner[x.id] === g.user!.id)
    if (!o) return err(404, 'Pedido não encontrado.', 'Not Found')
    const input = (await request.json()) as ReviewInput
    const bad = validateReview(o, input)
    if (bad) return err(bad.status, bad.message, bad.status === 409 ? 'Conflict' : 'Unprocessable Entity')
    o.reviews.push({ target: input.target, rating: input.rating, comment: input.comment?.trim() || undefined, createdAt: new Date().toISOString() })
    save()
    return HttpResponse.json(o, { status: 201 })
  }),
  http.get('/api/orders', ({ request }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    expire()
    return HttpResponse.json(db.orders.filter((o) => db.orderOwner[o.id] === g.user!.id))
  }),
  http.get('/api/orders/:id', ({ request, params }) => {
    const g = guard(request, 'CLIENTE'); if (g.res) return g.res
    expire()
    const o = db.orders.find((x) => x.id === params.id && db.orderOwner[x.id] === g.user!.id)
    return o ? HttpResponse.json(o) : err(404, 'Pedido não encontrado.', 'Not Found')
  }),

  // ---------- Cozinha (RF6) ----------
  http.get('/api/kitchen/orders', ({ request }) => {
    const g = guard(request, 'COZINHEIRO'); if (g.res) return g.res
    const list: KitchenOrder[] = db.orders
      // retirada pronta fica na fila até o cliente buscar; entrega pronta já é do entregador
      .filter((o) => o.status === 'PAGO' || o.status === 'EM_PREPARO' || (o.status === 'PRONTO' && o.fulfillment === 'RETIRADA'))
      .sort((a, b) => paidAt(a).localeCompare(paidAt(b))) // ordem de chegada
      .map((o) => ({ id: o.id, number: o.number, status: o.status, customerName: o.customerName, fulfillment: o.fulfillment, lines: o.lines, history: o.history, paidAt: paidAt(o) }))
    return HttpResponse.json(list)
  }),
  // Histórico: últimos 20 pedidos que já saíram da fila e foram pagos (pedido nunca pago não passou pela cozinha).
  http.get('/api/kitchen/orders/history', ({ request }) => {
    const g = guard(request, 'COZINHEIRO'); if (g.res) return g.res
    const changedAt = (o: Order) => o.history.at(-1)?.at ?? o.createdAt
    const list: KitchenHistoryOrder[] = db.orders
      .filter((o) => ['PRONTO', 'SAIU_PARA_ENTREGA', 'ENTREGUE', 'CANCELADO'].includes(o.status) && o.history.some((h) => h.to === 'PAGO') && !(o.status === 'PRONTO' && o.fulfillment === 'RETIRADA'))
      .sort((a, b) => changedAt(b).localeCompare(changedAt(a)))
      .slice(0, 20)
      .map((o) => ({ id: o.id, number: o.number, status: o.status, customerName: o.customerName, fulfillment: o.fulfillment, lines: o.lines, history: o.history, paidAt: paidAt(o), statusChangedAt: changedAt(o) }))
    return HttpResponse.json(list)
  }),
  ...(['start', 'ready', 'cancel', 'handover'] as const).map((action) =>
    http.post(`/api/kitchen/orders/:id/${action}`, ({ request, params }) => {
      const g = guard(request, 'COZINHEIRO'); if (g.res) return g.res
      const o = db.orders.find((x) => x.id === params.id)
      if (!o) return err(404, 'Pedido não encontrado.', 'Not Found')
      const from = { start: ['PAGO'], ready: ['EM_PREPARO'], cancel: ['PAGO', 'EM_PREPARO', 'PRONTO'], handover: ['PRONTO'] }[action]
      if (!from.includes(o.status)) return err(409, 'Este pedido mudou de situação. A lista foi atualizada.', 'Conflict')
      if (action === 'handover' && o.fulfillment !== 'RETIRADA') return err(409, 'Este pedido é de entrega: quem leva é o entregador.', 'Conflict')
      if (action === 'start') setStatus(o, 'EM_PREPARO', g.user!.name)
      if (action === 'ready') { setStatus(o, 'PRONTO', g.user!.name); if (o.fulfillment === 'ENTREGA') publish('order.ready', { orderId: o.id }, 'ENTREGADOR') }
      if (action === 'handover') setStatus(o, 'ENTREGUE', g.user!.name)
      if (action === 'cancel') cancelOrder(o, g.user!.name)
      save()
      return HttpResponse.json({ id: o.id, number: o.number, status: o.status, customerName: o.customerName, fulfillment: o.fulfillment, lines: o.lines, history: o.history, paidAt: paidAt(o) } satisfies KitchenOrder)
    }),
  ),

  // ---------- Entregas (RF7) ----------
  http.get('/api/deliveries/queue', ({ request }) => {
    const g = guard(request, 'ENTREGADOR'); if (g.res) return g.res
    const list: DeliveryOrder[] = db.orders
      .filter((o) => o.status === 'PRONTO' && o.fulfillment === 'ENTREGA') // retirada nunca entra na fila
      .sort((a, b) => enteredAt(a, 'PRONTO').localeCompare(enteredAt(b, 'PRONTO')))
      // sem endereço completo nem nome: só depois de aceitar a entrega
      .map(deliveryView)
    return HttpResponse.json(list)
  }),
  http.get('/api/deliveries/mine', ({ request }) => {
    const g = guard(request, 'ENTREGADOR'); if (g.res) return g.res
    const list: DeliveryOrder[] = db.orders
      .filter((o) => db.orderCourier[o.id] === g.user!.id && (o.status === 'SAIU_PARA_ENTREGA' || o.status === 'ENTREGUE'))
      .sort((a, b) => enteredAt(b, b.status).localeCompare(enteredAt(a, a.status)))
      .map(assignedView)
    return HttpResponse.json(list)
  }),
  http.post('/api/deliveries/:id/accept', ({ request, params }) => {
    const g = guard(request, 'ENTREGADOR'); if (g.res) return g.res
    const o = db.orders.find((x) => x.id === params.id)
    if (!o) return err(404, 'Pedido não encontrado.', 'Not Found')
    if (o.fulfillment === 'RETIRADA') return err(409, 'Este pedido é para retirada na loja.', 'Conflict')
    // Concorrência (PRD RF7): só um entregador consegue; o segundo recebe 409.
    if (o.status !== 'PRONTO') return err(409, 'Este pedido já foi aceito por outro entregador.', 'Conflict')
    db.orderCourier[o.id] = g.user!.id; o.courierName = g.user!.name
    setStatus(o, 'SAIU_PARA_ENTREGA', g.user!.name); save()
    return HttpResponse.json(assignedView(o))
  }),
  http.post('/api/deliveries/:id/deliver', ({ request, params }) => {
    const g = guard(request, 'ENTREGADOR'); if (g.res) return g.res
    const o = db.orders.find((x) => x.id === params.id && db.orderCourier[x.id] === g.user!.id)
    if (!o) return err(404, 'Entrega não encontrada.', 'Not Found')
    if (o.status !== 'SAIU_PARA_ENTREGA') return err(409, 'Esta entrega não está em andamento.', 'Conflict')
    setStatus(o, 'ENTREGUE', g.user!.name); save()
    return HttpResponse.json(assignedView(o))
  }),

  // ---------- SSE: um endpoint por perfil (/events/me, /events/kitchen, /events/delivery) ----------
  sse('/api/events/:who', ({ client, request }) => {
    const u = authUser(request)
    const cid = new URL(request.url).searchParams.get('cid')
    const off = () => { bus.removeEventListener('evt', on); window.removeEventListener('sse:closed', onClosed) }
    // Escrever num stream que o navegador já fechou faz o MSW registrar erro; por isso paramos assim que o hook avisa o fechamento.
    const onClosed = (e: Event) => { if ((e as CustomEvent).detail === cid) off() }
    function on(e: Event) {
      const { type, data, target } = (e as CustomEvent).detail
      if (!u || (target !== u.id && target !== u.role)) return
      try { client.send({ event: type, data }) } catch { off() }
    }
    bus.addEventListener('evt', on)
    window.addEventListener('sse:closed', onClosed)
    request.signal.addEventListener('abort', off)
  }),
]
