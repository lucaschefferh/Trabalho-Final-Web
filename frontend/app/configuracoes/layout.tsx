import { RequireRole } from '../_components/RequireRole'

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireRole roles={['CLIENTE']}>{children}</RequireRole>
}
