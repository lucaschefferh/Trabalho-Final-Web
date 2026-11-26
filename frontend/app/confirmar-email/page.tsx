'use client'

import { AuthLayout } from '../_components/AuthLayout'
import { useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef } from 'react'
import { authService } from '@/lib/services'
import { ErrorBox } from '../_components/ui'

function ConfirmContent() {
  const token = useSearchParams().get('token') ?? ''
  const m = useMutation({ mutationFn: () => authService.confirmEmail(token) })
  const fired = useRef(false)
  // StrictMode executa efeitos 2x em dev e o token é de uso único: trava com ref.
  useEffect(() => { if (!fired.current) { fired.current = true; m.mutate() } })

  return (
    <AuthLayout>
    <div className="">
      <p className="eyebrow">Conta</p>
      <h1 className="mb-4 text-4xl">Confirmação de e-mail</h1>
      {m.isPending && <p>Confirmando…</p>}
      {m.isSuccess && <div className="alert alert-ok">E-mail confirmado! <Link href="/login">Entrar</Link></div>}
      <ErrorBox error={m.error} />
    </div>
    </AuthLayout>
  )
}

export default function ConfirmarEmailPage() {
  return <Suspense><ConfirmContent /></Suspense>
}
