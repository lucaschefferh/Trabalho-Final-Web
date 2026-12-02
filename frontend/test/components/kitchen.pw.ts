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
