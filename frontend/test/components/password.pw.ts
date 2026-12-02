import { expect, test } from '@playwright/test'

const wrong = { statusCode: 400, message: 'Senha atual incorreta.', error: 'Bad Request' }

test('o erro "senha atual incorreta" some quando a pessoa edita o campo', async ({ mount, page }) => {
  let calls = 0
  await page.route('**/api/me/password', (route) => {
    calls++
    return route.fulfill({ status: 400, json: wrong })
  })
  const c = await mount('password/Trocar')
  const current = c.getByLabel('Senha atual')
  await current.fill('errada')
  await c.getByLabel('Nova senha (mín. 6)').fill('senha-nova')
  await c.getByLabel('Confirmar nova senha').fill('senha-nova')
  await c.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(c.getByRole('alert')).toHaveText('Senha atual incorreta.')

  await current.fill('') // apagar a senha atual já invalida a mensagem do servidor
  await expect(c.getByText('Senha atual incorreta.')).toHaveCount(0)
  await expect(c.getByRole('alert')).toHaveText('Informe a senha atual') // sobra só a validação do próprio campo
  expect(calls).toBe(1)
})

test('o erro também some ao editar outro campo e volta se o servidor recusar de novo', async ({ mount, page }) => {
  await page.route('**/api/me/password', (route) => route.fulfill({ status: 400, json: wrong }))
  const c = await mount('password/Trocar')
  await c.getByLabel('Senha atual').fill('errada')
  const next = c.getByLabel('Nova senha (mín. 6)')
  const confirm = c.getByLabel('Confirmar nova senha')
  await next.fill('senha-nova')
  await confirm.fill('senha-nova')
  await c.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(c.getByRole('alert')).toHaveText('Senha atual incorreta.')

  await next.fill('outra-senha') // editar qualquer campo invalida a mensagem
  await confirm.fill('outra-senha')
  await expect(c.getByRole('alert')).toHaveCount(0) // o erro era da tentativa anterior

  await c.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(c.getByRole('alert')).toHaveText('Senha atual incorreta.')
})

test('troca com sucesso avisa quem chamou', async ({ mount, page }) => {
  await page.route('**/api/me/password', (route) => route.fulfill({ status: 204 }))
  const c = await mount('password/Trocar')
  await c.getByLabel('Senha atual').fill('senha-atual')
  await c.getByLabel('Nova senha (mín. 6)').fill('senha-nova')
  await c.getByLabel('Confirmar nova senha').fill('senha-nova')
  await c.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(c.getByText('senha trocada')).toBeVisible()
})
