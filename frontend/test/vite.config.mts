import path from 'node:path'
import { defineConfig } from 'vite'

const front = path.resolve(import.meta.dirname, '..')

// Servidor só dos testes de componente.
export default defineConfig({
  root: path.join(import.meta.dirname, 'gallery'),
  resolve: {
    alias: {
      '@': front,
      // Fora do Next não há roteador: o dublê só registra o redirecionamento.
      'next/navigation': path.join(import.meta.dirname, 'gallery/next-navigation.ts'),
    },
  },
  define: { 'process.env.NEXT_PUBLIC_USE_MOCKS': '"false"' },
  server: { port: 5273, strictPort: true },
})
