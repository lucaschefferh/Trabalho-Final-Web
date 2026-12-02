'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'
import { meService } from '@/lib/services'
import { type ChangePasswordForm as Values, changePasswordSchema } from '@/schemas/auth'
import { ErrorBox, Field, PasswordInput } from './ui'

export function ChangePasswordForm({ onChanged }: { onChanged: () => void | Promise<void> }) {
  const { register, handleSubmit, watch, formState: { errors } } = useForm<Values>({ resolver: zodResolver(changePasswordSchema) })
  const m = useMutation({
    mutationFn: (v: Values) => meService.changePassword(v.currentPassword, v.newPassword),
    onSuccess: onChanged,
  })
  useClearErrorOnEdit(watch, [m])
  return (
    <section className="rounded-2xl bg-sand p-6">
      <h2 className="mb-1 text-xl">Alterar senha</h2>
      <p className="mb-4 text-sm text-muted">Você será desconectado e receberá um e-mail confirmando a alteração.</p>
      <form noValidate onSubmit={handleSubmit((v) => m.mutate(v))}>
        <Field label="Senha atual" error={errors.currentPassword?.message}><PasswordInput autoComplete="current-password" {...register('currentPassword')} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nova senha (mín. 6)" error={errors.newPassword?.message}><PasswordInput autoComplete="new-password" {...register('newPassword')} /></Field>
          <Field label="Confirmar nova senha" error={errors.confirmPassword?.message}><PasswordInput autoComplete="new-password" {...register('confirmPassword')} /></Field>
        </div>
        <ErrorBox error={m.error} />
        <button className="btn" disabled={m.isPending || m.isSuccess}>{m.isPending ? 'Alterando…' : 'Alterar senha'}</button>
      </form>
    </section>
  )
}
