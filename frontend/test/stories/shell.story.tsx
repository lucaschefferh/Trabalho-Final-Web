import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppShell } from '@/app/_components/AppShell'
import { AuthProvider } from '@/app/_providers/auth'
import { CartProvider } from '@/app/_providers/cart'
import { ConfirmProvider } from '@/app/_providers/confirm'

// Casca completa (cabeçalho, sacola e gaveta da conta) com os mesmos provedores do app.
export const Casca = () => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider><CartProvider><ConfirmProvider><AppShell><p>conteúdo da página</p></AppShell></ConfirmProvider></CartProvider></AuthProvider>
  </QueryClientProvider>
)
