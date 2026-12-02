'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { authService } from '@/lib/services'
import { type ConfirmForm, confirmSchema } from '@/schemas/auth'
import { ErrorBox, Field } from './ui'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

const RESEND_SECONDS = 60 // mesmo intervalo mínimo do servidor

// E-mail + código de 6 números recebido por e-mail. `justSent`: um código acabou de sair.
export function ConfirmEmailForm({ initialEmail, justSent, onConfirmed }: { initialEmail: string; justSent: boolean; onConfirmed: () => void }) {
  const { register, control, handleSubmit, getValues, trigger, resetField, watch, formState: { errors } } = useForm<ConfirmForm>({
    resolver: zodResolver(confirmSchema), defaultValues: { email: initialEmail, code: '' },
  })
  const [wait, setWait] = useState(justSent ? RESEND_SECONDS : 0)
  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const confirm = useMutation({
    mutationFn: (f: ConfirmForm) => authService.confirmEmail(f.email, f.code),
    onSuccess: onConfirmed,
    onError: () => resetField('code'), // limpa para digitar de novo
  })
  const resend = useMutation({
    mutationFn: (email: string) => authService.resendConfirmation(email),
    onSuccess: () => { setWait(RESEND_SECONDS); resetField('code'); confirm.reset() },
  })
  useClearErrorOnEdit(watch, [confirm, resend])

  return (
    <form noValidate onSubmit={handleSubmit((f) => { resend.reset(); confirm.mutate(f) })}>
      <Field label="E-mail do cadastro" error={errors.email?.message}><input type="email" autoComplete="email" {...register('email')} /></Field>
      <div className="mb-5">
        <label className="label" htmlFor="codigo">Código de 6 números</label>
        <Controller control={control} name="code" render={({ field }) => (
          <InputOTP id="codigo" maxLength={6} pattern={REGEXP_ONLY_DIGITS} inputMode="numeric" autoComplete="one-time-code" value={field.value} onChange={field.onChange}>
            <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
          </InputOTP>
        )} />
        {errors.code && <span role="alert" className="mt-1 block text-sm text-brand">{errors.code.message}</span>}
      </div>
      <ErrorBox error={confirm.error ?? resend.error} />
      {resend.isSuccess && <p role="status" className="alert alert-ok">{resend.data.message}</p>}
      <button className="btn w-full" disabled={confirm.isPending}>{confirm.isPending ? 'Conferindo…' : 'Confirmar e-mail'}</button>
      <p className="mt-5 text-center text-sm text-ink-soft">
        Não recebeu? Veja o spam ou{' '}
        <button type="button" className="btn-link disabled:cursor-not-allowed disabled:text-muted disabled:no-underline" disabled={wait > 0 || resend.isPending}
          onClick={async () => { if (await trigger('email')) resend.mutate(getValues('email')) }}>
          {wait > 0 ? `reenvie em ${wait}s` : 'reenvie o código'}
        </button>
      </p>
    </form>
  )
}
