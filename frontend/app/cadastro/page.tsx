'use client'

import { AuthLayout } from '../_components/AuthLayout'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { setPendingEmail } from '@/lib/pendingEmail'
import { useForm } from 'react-hook-form'
import { authService, storeService } from '@/lib/services'
import { type RegisterForm, registerSchema } from '@/schemas/auth'
import { ErrorBox, Field, PasswordInput } from '../_components/ui'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

export default function CadastroPage() {
  const hoods = useQuery({ queryKey: ['neighborhoods'], queryFn: storeService.neighborhoods })
  const router = useRouter()
  const { register, handleSubmit, watch, formState: { errors } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema), defaultValues: { consent: false },
  })
  // Cadastro feito: o próximo passo é digitar o código recebido por e-mail.
  const m = useMutation({
    mutationFn: (v: RegisterForm) => authService.register({ ...v, consent: true }),
    onSuccess: (_, v) => { setPendingEmail(v.email); router.push('/confirmar-email') },
  })
  useClearErrorOnEdit(watch, [m])

  return (
    <AuthLayout>
    <form className="" noValidate onSubmit={handleSubmit((v) => m.mutate(v))}>
      <p className="eyebrow">Novo por aqui?</p>
      <h1 className="mb-6 text-4xl">Criar conta</h1>
      <Field label="Nome" error={errors.name?.message}><input autoComplete="name" {...register('name')} /></Field>
      <Field label="E-mail" error={errors.email?.message}><input type="email" autoComplete="email" {...register('email')} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Telefone" error={errors.phone?.message}><input placeholder="(45) 90000-0000" autoComplete="tel" {...register('phone')} /></Field>
        <Field label="Senha (mín. 6)" error={errors.password?.message}><PasswordInput autoComplete="new-password" {...register('password')} /></Field>
      </div>
      <h2 className="mb-4 mt-6 text-xl">Endereço de entrega</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="CEP" error={errors.address?.cep?.message}><input placeholder="85892-000" {...register('address.cep')} /></Field>
        <Field label="Bairro" error={errors.address?.neighborhood?.message}>
          <select {...register('address.neighborhood')}>
            <option value="">Selecione…</option>
            {hoods.data?.map((h) => <option key={h.name}>{h.name}</option>)}
          </select>
        </Field>
        <Field label="Rua" error={errors.address?.street?.message}><input {...register('address.street')} /></Field>
        <Field label="Número" error={errors.address?.number?.message}><input {...register('address.number')} /></Field>
      </div>
      <label className="mb-1 flex items-start gap-2">
        <input type="checkbox" className="mt-1" {...register('consent')} />
        <span className="text-sm text-ink-soft">Concordo com o tratamento dos meus dados para a realização dos pedidos (LGPD).</span>
      </label>
      {errors.consent && <p role="alert" className="mb-2 text-sm text-red-700">{errors.consent.message}</p>}
      <ErrorBox error={m.error} />
      <button className="btn mt-4 w-full" disabled={m.isPending || m.isSuccess}>{m.isPending ? 'Criando…' : 'Criar conta'}</button>
      <p className="mt-6 text-center text-sm text-ink-soft">Já tem conta? <Link href="/login" className="font-semibold">Entrar</Link></p>
    </form>
    </AuthLayout>
  )
}
