'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setAccessToken } from '@/lib/api'
import { authService } from '@/lib/services'
import type { Role, User } from '@/lib/types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}
const AuthContext = createContext<AuthState | null>(null)

export const homeFor: Record<Role, string> = {
  CLIENTE: '/', COZINHEIRO: '/cozinha', ENTREGADOR: '/entregas', ADMIN: '/admin',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Restaura a sessão pelo refresh token (cookie httpOnly) ao abrir o app.
  useEffect(() => {
    authService.refresh()
      .then((r) => { setAccessToken(r.accessToken); setUser(r.user) })
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await authService.login(email, password)
    setAccessToken(r.accessToken); setUser(r.user)
    return r.user
  }, [])
  const logout = useCallback(async () => {
    await authService.logout().catch(() => undefined)
    setAccessToken(null); setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout])
  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
