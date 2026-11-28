import { defineConfig, devices } from '@playwright/test'

// Testes de componente (unitários): cada componente é montado sozinho numa galeria servida pelo Vite.
// Não sobem o app nem a API. Usa o Google Chrome instalado (PW_CHANNEL=chromium para o do Playwright).
const url = 'http://localhost:5273/'

export default defineConfig({
  testDir: './test/components',
  testMatch: '**/*.pw.ts',
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'chrome', baseURL: url },
  webServer: { command: 'vite --config test/vite.config.mts', url, reuseExistingServer: !process.env.CI },
})
