import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import CozinhaPage from '@/app/cozinha/page'
import { ConfirmProvider } from '@/app/_providers/confirm'

// Cliente novo a cada montagem: o cache de uma história não pode vazar para a outra.
export const Painel = () => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <ConfirmProvider><CozinhaPage /></ConfirmProvider>
  </QueryClientProvider>
)
