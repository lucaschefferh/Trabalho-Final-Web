'use client'

import { Trash2 } from 'lucide-react'
import Link from 'next/link'
import { brl } from '@/lib/money'
import { Photo, Stepper } from '../_components/ui'
import { useCart } from '../_providers/cart'

export default function CarrinhoPage() {
  const { lines, setQty, remove, count } = useCart()
  if (lines.length === 0) return (
    <div className="card mx-auto max-w-md !p-10 text-center"><h1 className="mb-3 text-3xl">Seu pedido está vazio</h1><p className="mb-6 text-ink-soft">Escolha um prato no cardápio.</p><Link href="/" className="btn">Ver cardápio</Link></div>
  )
  const est = lines.reduce((s, l) => s + l.estimatedUnitCents * l.quantity, 0)
  return (
    <>
      <p className="eyebrow">Sacola</p>
      <h1 className="mb-2 text-4xl">Seu pedido</h1>
      <p className="mb-8 text-ink-soft">Você tem {count} {count === 1 ? 'item' : 'itens'} no pedido.</p>
      <ul className="mb-6 space-y-3">
        {lines.map((l) => (
          <li className="flex gap-4 rounded-[24px] bg-white p-4 shadow-card" key={l.key}>
            <Photo src={l.imageUrl} className="h-24 w-24 shrink-0 rounded-2xl" />
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-2">
                <b className="text-lg leading-tight">{l.name}</b>
                <button className="text-muted hover:text-brand" aria-label={`Remover ${l.name}`} onClick={() => remove(l.key)}><Trash2 size={18} /></button>
              </div>
              {l.summary.length > 0 && <p className="text-sm text-muted">{l.summary.join(' · ')}</p>}
              {l.note && <p className="text-sm text-muted">Obs.: {l.note}</p>}
              <div className="mt-auto flex items-center justify-between pt-2">
                <Stepper value={l.quantity} onChange={(n) => setQty(l.key, n)} />
                <span className="text-lg font-bold text-brand">{brl(l.estimatedUnitCents * l.quantity)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="card">
        <div className="total-big !mt-0 !border-0 !pt-0"><span>Subtotal estimado</span><span>{brl(est)}</span></div>
        <p className="mb-5 text-sm text-muted">Taxa de entrega e descontos são calculados no checkout.</p>
        <Link href="/checkout" className="btn w-full">Ir para o checkout</Link>
      </div>
    </>
  )
}
