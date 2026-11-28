import { expect, test, type Page } from '@playwright/test'
import type { Role } from '../../lib/types'

// A API é simulada: o teste é só da guarda de rota (a autorização de verdade é o RBAC do back-end).
const session = (page: Page, role: Role | null) =>
  page.route('**/api/auth/refresh', (route) =>
    role
      ? route.fulfill({ json: { accessToken: 't', user: { id: 'u', name: 'Teste', email: 't@demo.com', role } } })
      : route.fulfill({ status: 401, json: { statusCode: 401, message: 'Sessão expirada.', error: 'Unauthorized' } }),
  )

test('mostra o conteúdo para o papel permitido', async ({ mount, page }) => {
  await session(page, 'ADMIN')
  const c = await mount('require-role/AreaProtegida', { roles: ['ADMIN'] })
  await expect(c.getByRole('heading', { name: 'Área restrita' })).toBeVisible()
})

test('manda outro papel para a própria área', async ({ mount, page }) => {
  await session(page, 'COZINHEIRO')
  const c = await mount('require-role/AreaProtegida', { roles: ['ADMIN'] })
  await expect(page.locator('body')).toHaveAttribute('data-redirect', '/cozinha')
  await expect(c.getByText('Área restrita')).toBeHidden()
})

test('manda quem não entrou para o login', async ({ mount, page }) => {
  await session(page, null)
  const c = await mount('require-role/AreaProtegida', { roles: ['CLIENTE'] })
  await expect(page.locator('body')).toHaveAttribute('data-redirect', /^\/login\?from=/)
  await expect(c.getByText('Área restrita')).toBeHidden()
})
