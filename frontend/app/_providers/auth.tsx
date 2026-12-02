'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onSessionChange, setSession } from '@/lib/api'
import { authService } from '@/lib/services'
import type { Role, User } from '@/lib/types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  updateUser: (user: User) => void
}
const AuthContext = createContext<AuthState | null>(null)

export const homeFor: Record<Role, string> = {
  CLIENTE: '/', COZINHEIRO: '/cozinha', ENTREGADOR: '/entregas', ADMIN: '/admin',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Restaura a sessão pelo refresh token (cookie httpOnly) ao abrir o app.
  // O mesmo aviso cobre sessões renovadas ou encerradas no meio do uso.
  useEffect(() => {
    const off = onSessionChange(setUser)
    authService.refresh()
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
    return off
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await authService.login(email, password)
    setSession(r); setUser(r.user)
    return r.user
  }, [])
  const logout = useCallback(async () => {
    await authService.logout().catch(() => undefined)
    setSession(null); setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, login, logout, updateUser: setUser }), [user, loading, login, logout])
  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
