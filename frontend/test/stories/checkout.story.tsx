import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import CheckoutPage from '@/app/checkout/page'
import { AuthProvider } from '@/app/_providers/auth'
import { CartProvider } from '@/app/_providers/cart'
import { ConfirmProvider } from '@/app/_providers/confirm'

// A mesma composição de app/_providers, sem o gate de mocks. Cliente novo a cada montagem.
export const Checkout = () => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider><CartProvider><ConfirmProvider><CheckoutPage /></ConfirmProvider></CartProvider></AuthProvider>
  </QueryClientProvider>
)
