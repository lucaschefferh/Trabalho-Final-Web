'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import type { Role } from '@/lib/types'
import { homeFor, useAuth } from '../_providers/auth'

// Guarda de rota no cliente. A autorização de verdade é o RBAC do back-end (403); isto só orienta a navegação.
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const allowed = !!user && roles.includes(user.role)

  useEffect(() => {
    if (loading) return
    if (!user) router.replace(`/login?from=${encodeURIComponent(location.pathname)}`)
    else if (!allowed) router.replace(homeFor[user.role])
  }, [loading, user, allowed, router])

  if (loading || !allowed) return <p className="py-10 text-center font-light">Carregando…</p>
  return <>{children}</>
}
