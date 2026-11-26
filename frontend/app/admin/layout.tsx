import { AdminNav } from '../_components/AdminNav'
import { RequireRole } from '../_components/RequireRole'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={['ADMIN']}>
      <p className="eyebrow">Painel do administrador</p>
      <AdminNav />
      {children}
    </RequireRole>
  )
}
