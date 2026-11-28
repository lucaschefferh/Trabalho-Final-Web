import { expect, test } from '@playwright/test'

test('exige os 6 números e só aceita dígitos', async ({ mount }) => {
  const c = await mount('confirm/Codigo')
  const code = c.getByLabel('Código de 6 números')
  await code.pressSequentially('12ab3')
  await expect(code).toHaveValue('123')
  await c.getByRole('button', { name: 'Confirmar e-mail' }).click()
  await expect(c.getByRole('alert')).toHaveText('Digite os 6 números do código')
})

test('envia e-mail e código; mostra o erro da API e depois confirma', async ({ mount, page }) => {
  const sent: unknown[] = []
  await page.route('**/api/auth/confirm-email', (route) => {
    sent.push(route.request().postDataJSON())
    return sent.length === 1
      ? route.fulfill({ status: 400, json: { statusCode: 400, message: 'Código inválido ou expirado.', error: 'Bad Request' } })
      : route.fulfill({ json: { message: 'E-mail confirmado.' } })
  })
  const c = await mount('confirm/Codigo')
  const code = c.getByLabel('Código de 6 números')
  const submit = c.getByRole('button', { name: 'Confirmar e-mail' })
  await code.fill('000000')
  await submit.click()
  await expect(c.getByRole('alert')).toHaveText('Código inválido ou expirado.')
  await expect(code).toHaveValue('') // pronto para digitar de novo
  await code.fill('482913')
  await submit.click()
  await expect(c.getByText('confirmado')).toBeVisible()
  expect(sent[1]).toEqual({ email: 'maria@exemplo.org', code: '482913' })
})

test('reenvio fica bloqueado logo depois de um envio', async ({ mount }) => {
  const c = await mount('confirm/Codigo', { justSent: true })
  await expect(c.getByRole('button', { name: /reenvie em \d+s/ })).toBeDisabled()
})
