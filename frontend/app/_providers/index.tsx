'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import dynamic from 'next/dynamic'
import { useState, type ReactNode } from 'react'
import { AuthProvider } from './auth'
import { CartProvider } from './cart'
import { ConfirmProvider } from './confirm'

const MockGate = dynamic(() => import('./MockGate'), { ssr: false })
const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === 'true'

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }))
  const app = (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <CartProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
  return USE_MOCKS ? <MockGate>{app}</MockGate> : app
}
