import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import EntregasPage from '@/app/entregas/page'

// Cliente novo a cada montagem: o cache de uma história não pode vazar para a outra.
export const Painel = () => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <EntregasPage />
  </QueryClientProvider>
)
