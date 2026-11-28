import { RequireRole } from '@/app/_components/RequireRole'
import { AuthProvider } from '@/app/_providers/auth'
import type { Role } from '@/lib/types'

export const AreaProtegida = ({ roles }: { roles: Role[] }) => (
  <AuthProvider><RequireRole roles={roles}><h1>Área restrita</h1></RequireRole></AuthProvider>
)
