import { expect, test, type Page } from '@playwright/test'

const address = { id: 'ad1', cep: '85892-000', neighborhood: 'Centro', street: 'Rua das Flores', number: '100' }
const pickupInfo = { cep: '85892-000', neighborhood: 'Centro', street: 'Avenida Brasil', number: '1000', instructions: 'Retire no balcão e informe o número do pedido.' }
const line = { key: 'k1', itemId: 'i1', quantity: 1, choiceIds: [], addonIds: [], removedIngredients: [], name: 'Smash Clássico', summary: [], estimatedUnitCents: 2800 }

interface Sent { quotes: Record<string, unknown>[]; orders: Record<string, unknown>[] }

// A API é simulada: o foco é o que o checkout pede e mostra em cada forma de recebimento.
async function api(page: Page): Promise<Sent> {
  const sent: Sent = { quotes: [], orders: [] }
  await page.addInitScript((l) => localStorage.setItem('delivery-cart', JSON.stringify([l])), line)
  await page.route('**/api/auth/refresh', (r) => r.fulfill({ json: { accessToken: 't', user: { id: 'u1', name: 'Maria Silva', email: 'm@demo.com', role: 'CLIENTE' } } }))
  await page.route('**/api/me/addresses', (r) => r.fulfill({ json: [address] }))
  await page.route('**/api/delivery/neighborhoods', (r) => r.fulfill({ json: [{ name: 'Centro' }] }))
  await page.route('**/api/store/status', (r) => r.fulfill({ json: { open: true, freeShippingMinCents: 8000, minDeliveryFeeCents: 500, pickup: pickupInfo } }))
  await page.route('**/api/orders/quote', (r) => {
    const body = r.request().postDataJSON()
    sent.quotes.push(body)
    const retirada = body.fulfillment === 'RETIRADA'
    return r.fulfill({ json: { fulfillment: body.fulfillment ?? 'ENTREGA', subtotalCents: 2800, discountCents: 0, deliveryFeeCents: retirada ? 0 : 500, freeShipping: false, totalCents: retirada ? 2800 : 3300 } })
  })
  await page.route('**/api/orders', (r) => {
    if (r.request().method() !== 'POST') return r.fallback()
    const body = r.request().postDataJSON()
    sent.orders.push(body)
    return r.fulfill({ status: 201, json: { id: 'o9', number: 1001, status: 'AGUARDANDO_PAGAMENTO' } })
  })
  await page.route('**/api/orders/o9/pay', (r) => r.fulfill({ json: { id: 'o9' } }))
  return sent
}

test('a escolha entre entrega e retirada vem antes do endereço e do pagamento', async ({ mount, page }) => {
  await api(page)
  const c = await mount('checkout/Checkout')
  const y = async (name: string | RegExp) => (await c.getByRole('heading', { name }).or(c.getByText(name, { exact: true })).first().boundingBox())!.y
  const escolha = await y('Como você quer receber?')
  const endereco = await y('Endereço de entrega')
  const pagamento = await y('Forma de pagamento')
  expect(escolha).toBeLessThan(endereco)
  expect(endereco).toBeLessThan(pagamento)
  await expect(c.getByRole('radio', { name: /Entrega/ })).toBeChecked() // padrão
})

test('retirada: esconde o endereço do cliente, mostra o da loja e cota sem frete nem endereço', async ({ mount, page }) => {
  const sent = await api(page)
  const c = await mount('checkout/Checkout')
  await expect(c.getByText('Total', { exact: true })).toBeVisible()
  await expect(c.getByText('R$ 33,00').first()).toBeVisible() // entrega: 28 + 5 de frete

  await c.getByText('Retirada na loja').first().click()
  const loja = c.getByRole('region', { name: 'Retirada na loja' })
  await expect(loja).toContainText('Avenida Brasil, 1000')
  await expect(loja).toContainText('Retire no balcão')
  await expect(loja).toContainText('avisamos por e-mail')
  await expect(c.getByText('Endereço de entrega')).toHaveCount(0)
  await expect(c.getByText('Rua das Flores')).toHaveCount(0)

  await expect(c.getByText('Sem taxa').first()).toBeVisible()
  await expect(c.getByRole('button', { name: /Confirmar e pagar · R\$ 28,00/ })).toBeVisible()
  const last = sent.quotes.at(-1)!
  expect(last.fulfillment).toBe('RETIRADA')
  expect(last).not.toHaveProperty('addressId')
})

test('confirmar a retirada cria o pedido sem endereço e leva para o acompanhamento', async ({ mount, page }) => {
  const sent = await api(page)
  const c = await mount('checkout/Checkout')
  await c.getByText('Retirada na loja').first().click()
  const confirmar = c.getByRole('button', { name: /Confirmar e pagar · R\$ 28,00/ })
  await confirmar.click()
  await expect(page.locator('body')).toHaveAttribute('data-redirect', '/pedidos/o9')
  expect(sent.orders).toHaveLength(1)
  expect(sent.orders[0].fulfillment).toBe('RETIRADA')
  expect(sent.orders[0]).not.toHaveProperty('addressId')
})

test('voltar para entrega traz o endereço de volta e cobra o frete; o pedido leva o endereço', async ({ mount, page }) => {
  const sent = await api(page)
  const c = await mount('checkout/Checkout')
  await c.getByText('Retirada na loja').first().click()
  await c.getByText('Entrega', { exact: true }).first().click()
  await expect(c.getByText('Rua das Flores, 100')).toBeVisible()
  const confirmar = c.getByRole('button', { name: /Confirmar e pagar · R\$ 33,00/ })
  await confirmar.click()
  await expect(page.locator('body')).toHaveAttribute('data-redirect', '/pedidos/o9')
  expect(sent.orders[0]).toMatchObject({ fulfillment: 'ENTREGA', addressId: 'ad1' })
})
