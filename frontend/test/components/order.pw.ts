import { expect, test } from '@playwright/test'

test('OrderLines destaca o que a cozinha precisa ler', async ({ mount }) => {
  const c = await mount('order/Linhas')
  await expect(c).toContainText('2×Smash Clássico')
  await expect(c).toContainText('+ Bacon')
  await expect(c).toContainText('Sem Cebola')
  await expect(c).toContainText('Obs.: molho à parte')
})

test('PayForm começa em Pix e pede o final do cartão', async ({ mount }) => {
  const c = await mount('order/Pagamento')
  await expect(c.getByRole('radio', { name: /Pix/ })).toBeChecked()
  await c.getByText('Cartão de crédito').click()
  await c.getByRole('textbox').fill('1234')
  await expect(c.locator('output')).toHaveText('{"method":"CARTAO","cardLast4":"1234"}')
})

test('ItemDialog exige a opção obrigatória, calcula o preço e adiciona à sacola', async ({ mount, page }) => {
  const c = await mount('order/Personalizacao')
  const dialog = page.getByRole('dialog', { name: 'Smash Clássico' })
  await expect(dialog.getByRole('button', { name: 'Escolha: Ponto da carne' })).toBeDisabled()
  await dialog.getByText('Ao ponto').click()
  await dialog.getByText('Bacon').click()
  await dialog.getByRole('button', { name: 'Aumentar' }).click()
  await dialog.getByRole('button', { name: /Adicionar ao pedido · R\$\s64,00/ }).click()
  await expect(dialog).toBeHidden()
  await expect(c.locator('output')).toContainText('"quantity":2')
  await expect(c.locator('output')).toContainText('"addonIds":["a1"]')
})

test('ItemDialog fecha com Esc sem adicionar nada', async ({ mount, page }) => {
  const c = await mount('order/Personalizacao')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(c.locator('output')).toHaveText('[]')
})
