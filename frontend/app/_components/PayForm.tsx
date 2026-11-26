'use client'

import { CreditCard, QrCode } from 'lucide-react'
import { useState } from 'react'
import type { PayInput, PaymentMethod } from '@/lib/types'

// Pagamento simulado (PRD RF5): cartão final 0000 é recusado.
// Opções como cartões selecionáveis: o marcado fica escuro, como na escolha de ponto/pão do kit.
export function PayForm({ onChange }: { onChange: (p: PayInput) => void }) {
  const [method, setMethod] = useState<PaymentMethod>('PIX')
  const [last4, setLast4] = useState('')
  const emit = (m: PaymentMethod, l: string) => onChange({ method: m, cardLast4: m === 'CARTAO' ? l : undefined })
  const opts = [
    { id: 'PIX' as const, label: 'Pix', hint: 'Aprovação imediata', Icon: QrCode },
    { id: 'CARTAO' as const, label: 'Cartão de crédito', hint: 'À vista', Icon: CreditCard },
  ]
  return (
    <fieldset className="border-0 p-0">
      <legend className="mb-3 text-lg font-bold">Forma de pagamento</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {opts.map(({ id, label, hint, Icon }) => {
          const on = method === id
          return (
            <label key={id} className={`flex cursor-pointer items-center gap-3 rounded-xl p-4 transition ${on ? 'bg-charcoal text-white' : 'bg-sand text-ink hover:bg-sand-2'}`}>
              <input type="radio" name="pay" className="sr-only" checked={on} onChange={() => { setMethod(id); emit(id, last4) }} />
              <Icon size={22} strokeWidth={1.7} className={on ? 'text-white' : 'text-brand'} />
              <span><b className="block text-[15px]">{label}</b><span className={`text-xs ${on ? 'text-white/70' : 'text-muted'}`}>{hint}</span></span>
            </label>
          )
        })}
      </div>
      {method === 'CARTAO' && (
        <label className="mt-4 block">
          <span className="label">Final do cartão <span className="font-normal text-muted">(teste: 0000 é recusado)</span></span>
          <input inputMode="numeric" maxLength={4} pattern="\d{4}" required value={last4} onChange={(e) => { setLast4(e.target.value); emit('CARTAO', e.target.value) }} />
        </label>
      )}
    </fieldset>
  )
}
