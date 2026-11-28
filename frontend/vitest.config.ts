import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname) } },
  test: { environment: 'node', globals: true, include: ['mocks/**/*.spec.ts', 'test/unit/**/*.spec.ts'], exclude: ['node_modules/**'] },
})
