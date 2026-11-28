'use client'

import { AuthLayout } from '../_components/AuthLayout'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { setPendingEmail } from '@/lib/pendingEmail'
import { authService } from '@/lib/services'
import { type LoginForm, loginSchema } from '@/schemas/auth'
import { ErrorBox, errMsg, Field, PasswordInput } from '../_components/ui'
import { homeFor, useAuth } from '../_providers/auth'

function LoginContent() {
  const { user, login } = useAuth()
  const router = useRouter()
  // Só aceita caminhos internos (evita open redirect via ?from=https://site-malicioso).
  const rawFrom = useSearchParams().get('from')
  const from = rawFrom?.startsWith('/') && !rawFrom.startsWith('//') ? rawFrom : null
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })

  const m = useMutation({
    mutationFn: (v: LoginForm) => login(v.email, v.password),
    onSuccess: (u) => router.replace(from ?? homeFor[u.role]),
  })
  const resend = useMutation({
    mutationFn: () => authService.resendConfirmation(getValues('email')),
    onSuccess: () => { setPendingEmail(getValues('email')); router.push('/confirmar-email') },
  })

  useEffect(() => { if (user && !m.isPending && !m.isSuccess) router.replace(homeFor[user.role]) }, [user, m.isPending, m.isSuccess, router])

  const unconfirmed = m.error && errMsg(m.error) === 'EMAIL_NAO_CONFIRMADO'

  return (
    <AuthLayout>
    <form className="" noValidate onSubmit={handleSubmit((v) => m.mutate(v))}>
      <p className="eyebrow">Bem-vindo de volta</p>
      <h1 className="mb-2 text-4xl">Entrar</h1>
      <p className="mb-8 text-ink-soft">Entre para fazer seu pedido e acompanhar a entrega em tempo real.</p>
      <Field label="E-mail" error={errors.email?.message}><input type="email" autoComplete="email" {...register('email')} /></Field>
      <Field label="Senha" error={errors.password?.message}><PasswordInput autoComplete="current-password" {...register('password')} /></Field>
      <p className="-mt-2 mb-6 text-right text-sm font-semibold"><Link href="/esqueci-senha">Esqueci minha senha</Link></p>
      {unconfirmed ? (
        <div className="alert alert-info">
          Seu e-mail ainda não foi confirmado.{' '}
          <button type="button" className="btn-link" disabled={resend.isPending} onClick={() => resend.mutate()}>Receber um código e confirmar</button>
          <ErrorBox error={resend.error} />
        </div>
      ) : <ErrorBox error={m.error} />}
      <button className="btn w-full" disabled={m.isPending}>{m.isPending ? 'Entrando…' : 'Entrar'}</button>
      <p className="mt-6 text-center text-sm text-ink-soft">Não tem conta? <Link href="/cadastro" className="font-semibold">Cadastre-se</Link></p>
      {process.env.NEXT_PUBLIC_USE_MOCKS === 'true' && (
        <p className="mt-4 rounded-xl bg-sand p-3 text-center text-xs text-muted">Demo: cliente@demo.com · cozinha@demo.com · entregador@demo.com · entregador2@demo.com · admin@demo.com (senha 123456)</p>
      )}
    </form>
    </AuthLayout>
  )
}

// useSearchParams exige Suspense no App Router (a página é pré-renderizada sem a query).
export default function LoginPage() {
  return <Suspense><LoginContent /></Suspense>
}
