'use client'

import { Eye, EyeOff, Minus, Plus, Star } from 'lucide-react'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { HttpError } from '@/lib/api'
import type { Fulfillment, OrderStatus } from '@/lib/types'

export const statusLabel: Record<OrderStatus, string> = {
  AGUARDANDO_PAGAMENTO: 'Aguardando pagamento', PAGO: 'Pago', EM_PREPARO: 'Em preparo', PRONTO: 'Pronto',
  SAIU_PARA_ENTREGA: 'Saiu para entrega', ENTREGUE: 'Entregue', CANCELADO: 'Cancelado',
}

const statusStyle: Record<OrderStatus, string> = {
  AGUARDANDO_PAGAMENTO: 'bg-sand-3 text-ink', PAGO: 'bg-brand-soft text-brand-dark', EM_PREPARO: 'bg-brand-soft text-brand-dark',
  PRONTO: 'bg-charcoal text-white', SAIU_PARA_ENTREGA: 'bg-charcoal text-white',
  ENTREGUE: 'bg-leaf-soft text-leaf-deep', CANCELADO: 'bg-sand-3 text-muted',
}

// Na retirada não há entregador: o pedido fica "pronto para retirada" e termina em "retirado".
const pickupLabel: Partial<Record<OrderStatus, string>> = { PRONTO: 'Pronto para retirada', ENTREGUE: 'Retirado' }
export const statusText = (status: OrderStatus, fulfillment?: Fulfillment) =>
  (fulfillment === 'RETIRADA' && pickupLabel[status]) || statusLabel[status]

export const StatusBadge = ({ status, fulfillment }: { status: OrderStatus; fulfillment?: Fulfillment }) =>
  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${statusStyle[status]}`}>{statusText(status, fulfillment)}</span>

export const errMsg = (e: unknown) => e instanceof HttpError ? e.message : 'Não foi possível concluir. Tente novamente.'

export const ErrorBox = ({ error }: { error: unknown }) =>
  error ? <div className="alert alert-error" role="alert">{errMsg(error)}</div> : null

// Campo do kit: rótulo semibold acima, entrada em areia, erro do Zod abaixo.
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="mb-4 block">
      <span className="label">{label}</span>
      {children}
      {error && <span role="alert" className="mt-1 block text-sm text-brand">{error}</span>}
    </label>
  )
}

export function PasswordInput(props: ComponentProps<'input'>) {
  const [show, setShow] = useState(false)
  return (
    <span className="relative block">
      <input {...props} type={show ? 'text' : 'password'} className="!pr-12" />
      <button type="button" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShow(!show)} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
        {show ? <Eye size={20} strokeWidth={1.8} /> : <EyeOff size={20} strokeWidth={1.8} />}
      </button>
    </span>
  )
}

// Contador − N + em pílula (sacola e personalização do kit).
export function Stepper({ value, onChange, min = 0, max = 99 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sand-2 p-1 text-sm font-semibold">
      <button type="button" className="round-btn !border-0" aria-label="Diminuir" disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={14} strokeWidth={2.5} /></button>
      <span className="min-w-6 text-center" aria-live="polite">{value}</span>
      <button type="button" className="round-btn !border-0" aria-label="Aumentar" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={14} strokeWidth={2.5} /></button>
    </span>
  )
}

// Foto do prato; sem imagem, mostra um bloco em areia.
export function Photo({ src, className = '' }: { src?: string; className?: string }) {
  /* eslint-disable-next-line @next/next/no-img-element */
  return src ? <img src={src} alt="" loading="lazy" className={`object-cover ${className}`} /> : <div className={`bg-sand-3 ${className}`} />
}

const STAR_LABELS = ['Péssimo', 'Ruim', 'Ok', 'Bom', 'Excelente']

// Estrelas. Com `onChange`, é um grupo de rádio (setas do teclado trocam a nota); sem, é só exibição.
export function Stars({ value, onChange, size = 28, label }: { value?: number; onChange?: (n: number) => void; size?: number; label: string }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value || 0
  const star = (n: number) => <Star size={size} strokeWidth={1.6} className={n <= shown ? 'fill-brand text-brand' : 'text-sand-4'} aria-hidden />
  if (!onChange) return <span role="img" aria-label={`${label}: ${value} de 5`} className="inline-flex gap-1">{[1, 2, 3, 4, 5].map((n) => <span key={n}>{star(n)}</span>)}</span>
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1" onMouseLeave={() => setHover(0)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(5, (value ?? 0) + 1)) }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(Math.max(1, (value ?? 2) - 1)) }
      }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}: ${STAR_LABELS[n - 1]}`}
          tabIndex={value === n || (!value && n === 1) ? 0 : -1} onClick={() => onChange(n)} onMouseEnter={() => setHover(n)} className="rounded-md p-0.5 transition hover:scale-110">{star(n)}</button>
      ))}
      <span className="ml-3 min-w-20 text-sm font-semibold text-ink-soft" aria-live="polite">{shown ? STAR_LABELS[shown - 1] : ''}</span>
    </div>
  )
}
