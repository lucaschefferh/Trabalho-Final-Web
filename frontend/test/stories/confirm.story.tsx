import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { ConfirmEmailForm } from '@/app/_components/ConfirmEmailForm'

const client = new QueryClient()
export const Codigo = ({ justSent = false }: { justSent?: boolean }) => {
  const [done, setDone] = useState(false)
  return (
    <QueryClientProvider client={client}>
      {done ? <p>confirmado</p> : <ConfirmEmailForm initialEmail="maria@exemplo.org" justSent={justSent} onConfirmed={() => setDone(true)} />}
    </QueryClientProvider>
  )
}
