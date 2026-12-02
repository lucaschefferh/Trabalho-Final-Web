import { expect, test, type Page } from '@playwright/test'

const line = { key: 'k1', itemId: 'i1', quantity: 1, choiceIds: [], addonIds: [], removedIngredients: [], name: 'Smash Clássico', summary: [], estimatedUnitCents: 2800 }
const bag = (n: number) => new RegExp(`Abrir meu pedido, ${n} ${n === 1 ? 'item' : 'itens'}`)
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('delivery-cart'))

async function api(page: Page, loggedIn: boolean) {
  await page.addInitScript((l) => { if (!localStorage.getItem('delivery-cart')) localStorage.setItem('delivery-cart', JSON.stringify([l])) }, line)
  await page.route('**/api/auth/refresh', (r) => loggedIn
    ? r.fulfill({ json: { accessToken: 't', user: { id: 'u1', name: 'Maria Silva', email: 'm@demo.com', role: 'CLIENTE' } } })
    : r.fulfill({ status: 401, json: { statusCode: 401, message: 'Sessão expirada.', error: 'Unauthorized' } }))
  await page.route('**/api/auth/logout', (r) => r.fulfill({ status: 204 }))
  await page.route('**/api/auth/**', (r) => r.fallback())
  await page.route('**/api/store/status', (r) => r.fulfill({ json: { open: true, freeShippingMinCents: 8000, minDeliveryFeeCents: 500, pickup: { cep: '85892-000', neighborhood: 'Centro', street: 'Avenida Brasil', number: '1000' } } }))
  await page.route('**/api/events/**', (r) => r.abort())
}

test('sair da conta esvazia a sacola, para a próxima pessoa não herdar os itens', async ({ mount, page }) => {
  await api(page, true)
  const c = await mount('shell/Casca')
  await expect(c.getByRole('button', { name: bag(1) })).toBeVisible()

  await c.getByRole('button', { name: 'Conta' }).click()
  await page.getByRole('button', { name: 'Sair' }).click() // a gaveta é um portal, fora do #root

  await expect(page.locator('body')).toHaveAttribute('data-redirect', '/login')
  await expect(c.getByRole('button', { name: bag(0) })).toBeVisible()
  expect(await stored(page)).toBe('[]')
})

test('visitante sem login mantém a sacola até finalizar o pedido', async ({ mount, page }) => {
  await api(page, false)
  const c = await mount('shell/Casca')
  await expect(c.getByRole('link', { name: 'Entrar' }).first()).toBeVisible()
  await expect(c.getByRole('button', { name: bag(1) })).toBeVisible()
  expect(JSON.parse((await stored(page))!)).toHaveLength(1)
})
