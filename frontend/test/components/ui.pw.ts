import { expect, test } from '@playwright/test'

test('StatusBadge mostra o nome da situação', async ({ mount }) => {
  const c = await mount('ui/Status', { status: 'SAIU_PARA_ENTREGA' })
  await expect(c).toHaveText('Saiu para entrega')
})

test('Field associa o rótulo e mostra o erro', async ({ mount }) => {
  const c = await mount('ui/CampoComErro')
  await expect(c.getByRole('textbox', { name: /E-mail/ })).toBeVisible()
  await expect(c.getByRole('alert')).toHaveText('E-mail inválido')
})

test('PasswordInput alterna entre ocultar e mostrar', async ({ mount }) => {
  const c = await mount('ui/Senha')
  const input = c.getByLabel('Senha', { exact: true })
  await expect(input).toHaveAttribute('type', 'password')
  await c.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(input).toHaveAttribute('type', 'text')
})

test('Stepper respeita mínimo e máximo', async ({ mount }) => {
  const c = await mount('ui/Contador', { max: 3 })
  const less = c.getByRole('button', { name: 'Diminuir' })
  const more = c.getByRole('button', { name: 'Aumentar' })
  await expect(less).toBeDisabled()
  await more.click()
  await more.click()
  await expect(c).toContainText('3')
  await expect(more).toBeDisabled()
})

test('Stars escolhe a nota por clique e teclado', async ({ mount, page }) => {
  const c = await mount('ui/Estrelas')
  await c.getByRole('radio', { name: /^4 estrelas/ }).click()
  await expect(c.locator('output')).toHaveText('4')
  await c.getByRole('radio', { name: /^4 estrelas/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(c.locator('output')).toHaveText('5')
})

test('ErrorBox mostra a mensagem da API', async ({ mount }) => {
  const c = await mount('ui/ErroDaApi')
  await expect(c.getByRole('alert')).toHaveText('Cupom esgotado.')
})

test('ErrorBox não expõe erro interno', async ({ mount }) => {
  const c = await mount('ui/ErroInesperado')
  await expect(c.getByRole('alert')).toHaveText('Não foi possível concluir. Tente novamente.')
})
