'use client'

import { AuthLayout } from '../_components/AuthLayout'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { authService } from '@/lib/services'
import { resetSchema } from '@/schemas/auth'
import { ErrorBox, Field, PasswordInput } from '../_components/ui'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

type ResetForm = z.infer<typeof resetSchema>

function ResetContent() {
  const token = useSearchParams().get('token') ?? ''
  const { register, handleSubmit, watch, formState: { errors } } = useForm<ResetForm>({ resolver: zodResolver(resetSchema) })
  const m = useMutation({ mutationFn: (v: ResetForm) => authService.resetPassword(token, v.password) })
  useClearErrorOnEdit(watch, [m])
  return (
    <AuthLayout>
    <form className="" noValidate onSubmit={handleSubmit((v) => m.mutate(v))}>
      <p className="eyebrow">Segurança</p>
      <h1 className="mb-6 text-4xl">Nova senha</h1>
      <Field label="Nova senha (mín. 6)" error={errors.password?.message}><PasswordInput autoComplete="new-password" {...register('password')} /></Field>
      {m.isSuccess && <div className="alert alert-ok">Senha redefinida. <Link href="/login">Entrar</Link></div>}
      <ErrorBox error={m.error} />
      <button className="btn w-full" disabled={m.isPending || m.isSuccess}>Redefinir</button>
    </form>
    </AuthLayout>
  )
}

export default function RedefinirSenhaPage() {
  return <Suspense><ResetContent /></Suspense>
}
