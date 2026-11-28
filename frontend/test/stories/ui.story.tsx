import { useState } from 'react'
import { ErrorBox, Field, PasswordInput, Stars, StatusBadge, Stepper } from '@/app/_components/ui'
import { HttpError } from '@/lib/api'
import type { OrderStatus } from '@/lib/types'

export const Status = ({ status }: { status: OrderStatus }) => <StatusBadge status={status} />
export const CampoComErro = () => <Field label="E-mail" error="E-mail inválido"><input /></Field>
export const Senha = () => <PasswordInput aria-label="Senha" />
export const Contador = ({ max }: { max: number }) => {
  const [value, setValue] = useState(1)
  return <Stepper value={value} onChange={setValue} min={1} max={max} />
}
export const Estrelas = () => {
  const [value, setValue] = useState<number>()
  return <><Stars label="Nota" value={value} onChange={setValue} /><output>{value ?? 0}</output></>
}
export const ErroDaApi = () => <ErrorBox error={new HttpError(409, { statusCode: 409, message: 'Cupom esgotado.', error: 'Conflict' })} />
export const ErroInesperado = () => <ErrorBox error={new Error('detalhe interno')} />
