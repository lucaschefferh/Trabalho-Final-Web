'use client'

import Link from 'next/link'
import { useState } from 'react'
import { clearPendingEmail, usePendingEmail } from '@/lib/pendingEmail'
import { AuthLayout } from '../_components/AuthLayout'
import { ConfirmEmailForm } from '../_components/ConfirmEmailForm'

export default function ConfirmarEmailPage() {
  const pending = usePendingEmail()
  const [done, setDone] = useState(false)

  return (
    <AuthLayout>
      <div>
        <p className="eyebrow">{done ? 'Tudo certo' : 'Falta pouco'}</p>
        <h1 className="mb-3 text-4xl">{done ? 'E-mail confirmado!' : 'Confirme seu e-mail'}</h1>
        {done ? (
          <>
            <p className="mb-6 text-ink-soft">Sua conta está ativa. Entre para fazer o primeiro pedido.</p>
            <Link href="/login" className="btn w-full">Entrar</Link>
          </>
        ) : pending !== null && (
          <>
            <p className="mb-6 text-ink-soft">
              {pending ? <>Enviamos um código para <b>{pending}</b>. Ele vale por 15 minutos.</> : 'Informe o e-mail do cadastro e o código que você recebeu.'}
            </p>
            <ConfirmEmailForm initialEmail={pending} justSent={!!pending} onConfirmed={() => { setDone(true); clearPendingEmail() }} />
            {process.env.NEXT_PUBLIC_USE_MOCKS === 'true' && <p className="mt-4 rounded-xl bg-sand p-3 text-center text-xs text-muted">Modo demonstração, sem e-mail real: o código é 123456.</p>}
          </>
        )}
      </div>
    </AuthLayout>
  )
}
