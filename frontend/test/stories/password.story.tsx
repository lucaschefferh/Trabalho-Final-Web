import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { ChangePasswordForm } from '@/app/_components/ChangePasswordForm'

const client = new QueryClient()
export const Trocar = () => {
  const [done, setDone] = useState(false)
  return (
    <QueryClientProvider client={client}>
      {done ? <p>senha trocada</p> : <ChangePasswordForm onChanged={() => setDone(true)} />}
    </QueryClientProvider>
  )
}
