import { expect, test } from '@playwright/test'

// Os diálogos são desenhados num portal (fora do componente montado), por isso a busca é pela página.
test('Modal prende o foco, fecha com Esc e devolve o foco', async ({ mount, page }) => {
  const c = await mount('dialogs/Janela')
  const opener = c.getByRole('button', { name: 'Abrir janela' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Editar cupom' })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('Modal fecha pelo botão', async ({ mount, page }) => {
  const c = await mount('dialogs/Janela')
  await c.getByRole('button', { name: 'Abrir janela' }).click()
  await page.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('confirmação: confirmar executa, voltar e Esc desistem', async ({ mount, page }) => {
  const c = await mount('dialogs/Confirmacao')
  const ask = c.getByRole('button', { name: 'Pedir exclusão' })
  const dialog = page.getByRole('alertdialog', { name: 'Excluir o cupom?' })
  const answer = c.locator('output')

  await ask.click()
  await dialog.getByRole('button', { name: 'Excluir' }).click()
  await expect(answer).toHaveText('confirmado')
  await expect(ask).toBeFocused()

  await ask.click()
  await dialog.getByRole('button', { name: 'Voltar' }).click()
  await expect(answer).toHaveText('desistiu')

  await ask.click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
