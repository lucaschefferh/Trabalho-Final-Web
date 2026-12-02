import { expect, test, type Page } from '@playwright/test'

const line = { itemId: 'i1', choiceIds: [], addonIds: [], itemName: 'Smash Clássico', quantity: 2, unitPriceCents: 2800, choices: ['Ao ponto'], addons: ['Bacon'], removedIngredients: ['Cebola'], note: 'Sem pimenta, por favor' }
const at = (h: number, m: number) => new Date(2026, 11, 1, h, m).toISOString()
const base = {
  lines: [line], subtotalCents: 5600, discountCents: 500, deliveryFeeCents: 500, freeShipping: false, totalCents: 5600, couponCode: 'DESC5',
  paymentMethod: 'PIX', paidAt: at(14, 2), readyAt: new Date().toISOString(),
  history: [{ from: null, to: 'PAGO', at: at(14, 2), by: 'Sistema' }, { from: 'PAGO', to: 'EM_PREPARO', at: at(14, 5), by: 'Cozinha' }, { from: 'EM_PREPARO', to: 'PRONTO', at: at(14, 15), by: 'Cozinha' }],
}
const address = { id: 'a1', cep: '85892-000', neighborhood: 'Centro', street: 'Rua das Flores', number: '100' }
const queued = { ...base, id: 'o2', number: 1002, status: 'PRONTO', neighborhood: 'Centro' }
const active = { ...base, id: 'o1', number: 1001, status: 'SAIU_PARA_ENTREGA', neighborhood: 'Centro', address, customerName: 'Maria', customerPhone: '(45) 90000-0001' }
const done = { ...base, id: 'o0', number: 1000, status: 'ENTREGUE', neighborhood: 'Centro', address, customerName: 'João' }

async function api(page: Page, mine: object[]) {
  await page.route('**/api/deliveries/queue', (r) => r.fulfill({ json: [queued] }))
  await page.route('**/api/deliveries/mine', (r) => r.fulfill({ json: mine }))
  await page.route('**/api/events/delivery**', (r) => r.abort()) // sem tempo real nos testes
}

test('entrega em andamento mostra endereço, nome e telefone com link para ligar', async ({ mount, page }) => {
  await api(page, [active])
  const c = await mount('delivery/Painel')
  const mine = c.getByRole('region', { name: 'Minhas entregas' })
  await expect(mine).toContainText('Rua das Flores, 100')
  await expect(mine).toContainText('Maria')
  const phone = mine.getByRole('link', { name: 'Ligar para Maria' })
  await expect(phone).toHaveText('(45) 90000-0001')
  await expect(phone).toHaveAttribute('href', 'tel:45900000001')
})

test('a fila e as entregas concluídas não mostram telefone nem nome', async ({ mount, page }) => {
  await api(page, [done])
  const c = await mount('delivery/Painel')
  const fila = c.getByRole('region', { name: 'Fila de entregas' })
  await expect(fila).toContainText('#1002')
  await expect(fila).not.toContainText('90000')
  await expect(c.getByRole('region', { name: 'Entregues' })).toBeVisible()
  await expect(c.getByRole('link', { name: /ligar/i })).toHaveCount(0)
  await expect(c.getByText('João')).toHaveCount(0)
})

test('sem telefone (conta removida), a entrega aparece sem o link', async ({ mount, page }) => {
  const semTelefone = { ...active, customerPhone: undefined } // conta anonimizada: o campo não vem
  await api(page, [semTelefone])
  const c = await mount('delivery/Painel')
  await expect(c.getByRole('region', { name: 'Minhas entregas' })).toContainText('Rua das Flores, 100')
  await expect(c.getByRole('link', { name: /ligar/i })).toHaveCount(0)
})

test('card da fila mostra tudo do pedido: itens, observação, valores, cupom, pagamento e horários', async ({ mount, page }) => {
  await api(page, [])
  const c = await mount('delivery/Painel')
  const card = c.getByRole('article', { name: 'Pedido 1002' })
  for (const t of ['2×', 'Smash Clássico', 'Ao ponto', '+ Bacon', 'Sem Cebola', 'Obs.: Sem pimenta, por favor']) await expect(card).toContainText(t)
  const valores = card.getByLabel('Valores')
  await expect(valores).toContainText('Itens')
  await expect(valores).toContainText('DESC5')
  await expect(valores).toContainText('Total')
  await expect(valores).toContainText('R$') // sem NaN
  await expect(valores).not.toContainText('NaN')
  await expect(card).toContainText('Pago com Pix às 14:02')
  const timeline = card.getByRole('list', { name: 'Linha do tempo' })
  await expect(timeline).toContainText('Pago 14:02')
  await expect(timeline).toContainText('Em preparo 14:05')
  await expect(timeline).toContainText('Pronto 14:15')
  await expect(card.getByRole('button', { name: 'Aceitar entrega' })).toBeEnabled()
})

test('o card da fila não mostra endereço, nome nem telefone, e avisa que vêm depois do aceite', async ({ mount, page }) => {
  await api(page, [])
  const c = await mount('delivery/Painel')
  const card = c.getByRole('article', { name: 'Pedido 1002' })
  await expect(card).toContainText('Centro')
  await expect(card).toContainText('depois que você aceitar')
  await expect(card).not.toContainText('Rua das Flores')
  await expect(card).not.toContainText('90000')
  await expect(card.getByRole('link')).toHaveCount(0)
})

test('frete grátis e pedido sem cupom: mostra "Grátis" e esconde a linha de desconto', async ({ mount, page }) => {
  await page.route('**/api/deliveries/queue', (r) => r.fulfill({ json: [{ ...queued, freeShipping: true, deliveryFeeCents: 0, discountCents: 0, couponCode: undefined }] }))
  await page.route('**/api/deliveries/mine', (r) => r.fulfill({ json: [] }))
  await page.route('**/api/events/delivery**', (r) => r.abort())
  const c = await mount('delivery/Painel')
  const valores = c.getByRole('article', { name: 'Pedido 1002' }).getByLabel('Valores')
  await expect(valores).toContainText('Grátis')
  await expect(valores).not.toContainText('Desconto')
})

test('Aceitar entrega chama a API do pedido certo', async ({ mount, page }) => {
  await api(page, [])
  let accepted = ''
  await page.route('**/api/deliveries/*/accept', (r) => { accepted = r.request().url(); return r.fulfill({ json: active }) })
  const c = await mount('delivery/Painel')
  await c.getByRole('article', { name: 'Pedido 1002' }).getByRole('button', { name: 'Aceitar entrega' }).click()
  await expect.poll(() => accepted).toContain('/deliveries/o2/accept')
})
