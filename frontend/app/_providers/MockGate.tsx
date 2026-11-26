'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { enableMocks } from '@/mocks/enable'

// Carregado via next/dynamic({ ssr: false }): 'msw/browser' não existe no bundle do servidor.
// Nada renderiza antes de o Service Worker estar ativo; senão as primeiras chamadas
// (como o refresh da sessão) iriam para uma API que ainda não existe.
export default function MockGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  useEffect(() => { enableMocks().then(() => setReady(true)) }, [])
  return ready ? <>{children}</> : null
}
