import { expect, test, type Page } from '@playwright/test'

const line = { itemId: 'i1', choiceIds: [], addonIds: [], itemName: 'Smash Clássico', quantity: 2, unitPriceCents: 2800, choices: [], addons: [], removedIngredients: [] }
const base = { lines: [line], history: [], paidAt: new Date().toISOString() }
const queue = [{ ...base, id: 'o2', number: 1002, status: 'PAGO', customerName: 'Maria' }]
const history = [
  { ...base, id: 'o1', number: 1001, status: 'ENTREGUE', customerName: 'João', statusChangedAt: new Date().toISOString() },
  { ...base, id: 'o0', number: 1000, status: 'CANCELADO', customerName: 'Ana', statusChangedAt: new Date().toISOString() },
]

async function api(page: Page, hist: object[] = history) {
  await page.route('**/api/kitchen/orders', (r) => r.fulfill({ json: queue }))
  await page.route('**/api/kitchen/orders/history', (r) => r.fulfill({ json: hist }))
  await page.route('**/api/events/kitchen**', (r) => r.abort()) // sem tempo real nos testes
}

test('o cartão da fila mostra só o primeiro nome do cliente', async ({ mount, page }) => {
  await api(page)
  const c = await mount('kitchen/Painel')
  const ticket = c.getByRole('article')
  await expect(ticket).toContainText('#1002')
  await expect(ticket).toContainText('Maria')
})

test('aba Histórico lista os últimos pedidos com nome e situação, sem ações', async ({ mount, page }) => {
  await api(page)
  const c = await mount('kitchen/Painel')
  await c.getByRole('tab', { name: 'Histórico' }).click()
  const items = c.getByRole('list', { name: 'Últimos pedidos atendidos' }).getByRole('listitem')
  await expect(items).toHaveCount(2)
  await expect(items.first()).toContainText('#1001')
  await expect(items.first()).toContainText('João')
  await expect(items.first()).toContainText('2× Smash Clássico')
  await expect(items.first()).toContainText('Entregue')
  await expect(items.last()).toContainText('Cancelado')
  await expect(c.getByRole('button', { name: /iniciar preparo|marcar como pronto|cancelar/i })).toHaveCount(0)
})

test('histórico vazio mostra uma mensagem', async ({ mount, page }) => {
  await api(page, [])
  const c = await mount('kitchen/Painel')
  await c.getByRole('tab', { name: 'Histórico' }).click()
  await expect(c.getByText('Nenhum pedido atendido ainda')).toBeVisible()
})

test('o histórico só é buscado quando a aba é aberta', async ({ mount, page }) => {
  let calls = 0
  await api(page)
  await page.route('**/api/kitchen/orders/history', (r) => { calls++; return r.fulfill({ json: history }) })
  const c = await mount('kitchen/Painel')
  await expect(c.getByRole('article')).toBeVisible()
  expect(calls).toBe(0)
  await c.getByRole('tab', { name: 'Histórico' }).click()
  await expect(c.getByRole('list', { name: 'Últimos pedidos atendidos' })).toBeVisible()
  expect(calls).toBe(1)
})

// ---- retirada na loja: sem entregador, a cozinha entrega o pedido pronto ao cliente ----
const pickupReady = { ...base, id: 'o5', number: 1005, status: 'PRONTO', customerName: 'Lia', fulfillment: 'RETIRADA', history: [{ from: 'EM_PREPARO', to: 'PRONTO', at: new Date().toISOString(), by: 'Cozinha' }] }
const pickupCooking = { ...base, id: 'o6', number: 1006, status: 'EM_PREPARO', customerName: 'Rui', fulfillment: 'RETIRADA' }
const deliveryCooking = { ...base, id: 'o7', number: 1007, status: 'EM_PREPARO', customerName: 'Bia', fulfillment: 'ENTREGA' }

async function apiWith(page: Page, list: object[], hist: object[] = []) {
  await page.route('**/api/kitchen/orders', (r) => r.fulfill({ json: list }))
  await page.route('**/api/kitchen/orders/history', (r) => r.fulfill({ json: hist }))
  await page.route('**/api/events/kitchen**', (r) => r.abort())
}

test('retirada pronta espera o cliente numa seção própria, com o botão de entregar', async ({ mount, page }) => {
  await apiWith(page, [pickupReady])
  const c = await mount('kitchen/Painel')
  const secao = c.getByRole('region', { name: 'Aguardando retirada' })
  await expect(secao).toContainText('#1005')
  await expect(secao).toContainText('Lia')
  await expect(secao).toContainText('Retirada')
  await expect(secao.getByRole('button', { name: 'Entregue ao cliente' })).toBeVisible()
  await expect(c.getByText('1 aguardando retirada')).toBeVisible()
})

test('Entregue ao cliente chama a rota do pedido certo', async ({ mount, page }) => {
  await apiWith(page, [pickupReady])
  let called = ''
  await page.route('**/api/kitchen/orders/*/handover', (r) => { called = r.request().url(); return r.fulfill({ json: { ...pickupReady, status: 'ENTREGUE' } }) })
  const c = await mount('kitchen/Painel')
  await c.getByRole('button', { name: 'Entregue ao cliente' }).click()
  await expect.poll(() => called).toContain('/kitchen/orders/o5/handover')
})

test('em preparo: retirada vira "Pronto para retirada"; entrega continua "Marcar como pronto"', async ({ mount, page }) => {
  await apiWith(page, [pickupCooking, deliveryCooking])
  const c = await mount('kitchen/Painel')
  const retirada = c.getByRole('article').filter({ hasText: '#1006' })
  const entrega = c.getByRole('article').filter({ hasText: '#1007' })
  await expect(retirada.getByRole('button', { name: 'Pronto para retirada' })).toBeVisible()
  await expect(entrega.getByRole('button', { name: 'Marcar como pronto' })).toBeVisible()
  await expect(entrega).not.toContainText('Retirada')
  await expect(c.getByRole('region', { name: 'Aguardando retirada' })).toHaveCount(0) // nada pronto ainda
})

test('histórico: retirada concluída aparece como "Retirado", entrega como "Entregue"', async ({ mount, page }) => {
  const done = (o: object) => ({ ...base, statusChangedAt: new Date().toISOString(), ...o })
  await apiWith(page, [], [
    done({ id: 'h1', number: 1010, status: 'ENTREGUE', customerName: 'Lia', fulfillment: 'RETIRADA' }),
    done({ id: 'h2', number: 1009, status: 'ENTREGUE', customerName: 'Bia', fulfillment: 'ENTREGA' }),
  ])
  const c = await mount('kitchen/Painel')
  await c.getByRole('tab', { name: 'Histórico' }).click()
  const items = c.getByRole('list', { name: 'Últimos pedidos atendidos' }).getByRole('listitem')
  await expect(items.first()).toContainText('Retirado')
  await expect(items.first()).toContainText('Retirada')
  await expect(items.last()).toContainText('Entregue')
  await expect(items.last()).not.toContainText('Retirada')
})
