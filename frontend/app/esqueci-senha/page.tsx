'use client'

import { AuthLayout } from '../_components/AuthLayout'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { authService } from '@/lib/services'
import { forgotSchema } from '@/schemas/auth'
import type { z } from 'zod'
import { ErrorBox, Field } from '../_components/ui'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

type ForgotForm = z.infer<typeof forgotSchema>

export default function EsqueciSenhaPage() {
  const { register, handleSubmit, watch, formState: { errors } } = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema) })
  const m = useMutation({ mutationFn: (v: ForgotForm) => authService.forgotPassword(v.email) })
  useClearErrorOnEdit(watch, [m])
  return (
    <AuthLayout>
    <form className="" noValidate onSubmit={handleSubmit((v) => m.mutate(v))}>
      <p className="eyebrow">Recuperação de acesso</p>
      <h1 className="mb-2 text-4xl">Esqueci a senha</h1>
      <p className="mb-6 text-ink-soft">Informe seu e-mail e enviaremos um link para criar uma nova senha.</p>
      <Field label="E-mail" error={errors.email?.message}><input type="email" {...register('email')} /></Field>
      {m.isSuccess && <div className="alert alert-ok">{m.data.message}</div>}
      <ErrorBox error={m.error} />
      <button className="btn w-full" disabled={m.isPending}>Enviar link</button>
      <p className="mt-6 text-center text-sm"><Link href="/login" className="font-semibold">Voltar ao login</Link></p>
    </form>
    </AuthLayout>
  )
}
