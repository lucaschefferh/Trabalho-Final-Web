'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bike, CheckCircle2, CreditCard, Lock, MapPin, PackageCheck, Phone, Tag } from 'lucide-react'
import { brl } from '@/lib/money'
import { deliveryService } from '@/lib/services'
import type { DeliveryOrder } from '@/lib/types'
import { useEventStream } from '@/lib/useEventStream'
import { timeAgo, useNow } from '@/lib/useNow'
import { OrderLines } from '../_components/OrderLines'
import { ErrorBox, statusLabel } from '../_components/ui'

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const payLabel = { PIX: 'Pix', CARTAO: 'Cartão' } as const

// Card da fila: tudo sobre o pedido para decidir se aceita. Do cliente, só o bairro: endereço, nome e telefone vêm depois do aceite.
function QueueCard({ o, now, onAccept, busy }: { o: DeliveryOrder; now: number; onAccept: (id: string) => void; busy: boolean }) {
  const row = 'flex items-center justify-between gap-3'
  return (
    <article aria-label={`Pedido ${o.number}`} className="rounded-[20px] bg-white p-6 shadow-card">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="!mb-0 text-2xl">#{o.number}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm"><MapPin size={16} className="text-brand" /><b>{o.neighborhood}</b></p>
        </div>
        <span className="chip">pronto {timeAgo(o.readyAt, now)}</span>
      </header>

      <OrderLines lines={o.lines} />

      <dl aria-label="Valores" className="mt-5 space-y-1.5 border-t border-sand-3 pt-4 text-sm">
        <div className={row}><dt className="text-ink-soft">Itens</dt><dd>{brl(o.subtotalCents)}</dd></div>
        {o.discountCents > 0 && <div className={row}><dt className="flex items-center gap-1.5 text-ink-soft"><Tag size={14} />Desconto{o.couponCode && <span className="chip-leaf uppercase">{o.couponCode}</span>}</dt><dd className="text-leaf-deep">− {brl(o.discountCents)}</dd></div>}
        <div className={row}><dt className="text-ink-soft">Entrega</dt><dd>{o.freeShipping ? 'Grátis' : brl(o.deliveryFeeCents)}</dd></div>
        <div className={`${row} border-t border-sand-3 pt-2 text-lg font-bold`}><dt>Total</dt><dd className="text-brand">{brl(o.totalCents)}</dd></div>
      </dl>

      <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-soft"><CreditCard size={14} className="text-brand" />
        Pago{o.paymentMethod && <> com <b>{payLabel[o.paymentMethod]}</b></>}{o.paidAt && <> às {hhmm(o.paidAt)}</>}
      </p>
      <ol aria-label="Linha do tempo" className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted">
        {o.history.map((h, i) => <li key={i}>{i > 0 && <span aria-hidden className="mr-2">→</span>}{statusLabel[h.to]} {hhmm(h.at)}</li>)}
      </ol>

      <p className="mt-4 flex items-center gap-2 rounded-xl bg-sand px-3 py-2 text-xs text-ink-soft"><Lock size={14} className="shrink-0" />Endereço, nome e telefone do cliente aparecem depois que você aceitar.</p>
      <button className="btn mt-4 w-full" disabled={busy} onClick={() => onAccept(o.id)}>Aceitar entrega</button>
    </article>
  )
}

export default function EntregasPage() {
  const qc = useQueryClient()
  const now = useNow()
  const queue = useQuery({ queryKey: ['delivery', 'queue'], queryFn: deliveryService.queue })
  const mine = useQuery({ queryKey: ['delivery', 'mine'], queryFn: deliveryService.mine })
  // Tempo real (PRD RF7): pedido que fica PRONTO entra na fila; pedido aceito por outro some dela.
  useEventStream('/events/delivery', () => qc.invalidateQueries({ queryKey: ['delivery'] }))

  const act = useMutation({
    mutationFn: ({ a, id }: { a: 'accept' | 'deliver'; id: string }) => deliveryService[a](id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['delivery'] }), // em erro (409) a fila já se corrige
  })

  const ativas = (mine.data ?? []).filter((o) => o.status === 'SAIU_PARA_ENTREGA')
  const feitas = (mine.data ?? []).filter((o) => o.status === 'ENTREGUE')
  const fila = queue.data ?? []

  return (
    <>
      <p className="eyebrow">Painel do entregador</p>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl lg:text-5xl">Entregas</h1>
        <p className="flex items-center gap-2 text-sm font-semibold text-leaf"><span className="h-2 w-2 animate-pulse rounded-full bg-leaf" />Ao vivo · {fila.length} {fila.length === 1 ? 'pronto' : 'prontos'} para retirar</p>
      </div>
      <ErrorBox error={act.error} />

      {ativas.length > 0 && (
        <section aria-label="Minhas entregas" className="mb-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl"><Bike size={20} className="text-brand" />Minha entrega em andamento <span className="chip">{ativas.length}</span></h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {ativas.map((o) => (
              <article key={o.id} className="rounded-[20px] bg-white p-5 shadow-card ring-2 ring-charcoal">
                <header className="mb-3 flex items-start justify-between gap-3"><h3 className="!mb-0 text-2xl">#{o.number}</h3><span className="font-bold text-brand">{brl(o.totalCents)}</span></header>
                <div className="mb-4 flex gap-3 rounded-xl bg-sand p-4">
                  <MapPin size={20} className="mt-0.5 shrink-0 text-brand" />
                  <div><p className="font-bold">{o.address?.street}, {o.address?.number}</p><p className="text-sm text-ink-soft">{o.address?.neighborhood} · CEP {o.address?.cep}</p><p className="mt-1 text-sm">Cliente: <b>{o.customerName}</b></p>
                    {o.customerPhone && <p className="mt-1 flex items-center gap-1.5 text-sm"><Phone size={14} className="text-brand" /><a href={`tel:${o.customerPhone.replace(/\D/g, '')}`} aria-label={`Ligar para ${o.customerName}`} className="font-semibold">{o.customerPhone}</a></p>}</div>
                </div>
                <OrderLines lines={o.lines} />
                <button className="btn mt-5 w-full" disabled={act.isPending} onClick={() => act.mutate({ a: 'deliver', id: o.id })}><CheckCircle2 size={18} />Marcar como entregue</button>
              </article>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Fila de entregas">
        <h2 className="mb-4 flex items-center gap-2 text-xl"><PackageCheck size={20} className="text-brand" />Prontos para retirar <span className="chip">{fila.length}</span></h2>
        {queue.isPending && <p className="py-12 text-center text-muted">Carregando fila…</p>}
        {queue.isSuccess && fila.length === 0 && (
          <div className="card !p-12 text-center"><Bike size={40} strokeWidth={1.2} className="mx-auto mb-4 text-muted" /><p className="text-lg font-semibold">Nenhuma entrega disponível</p><p className="text-sm text-muted">Quando a cozinha marcar um pedido como pronto, ele aparece aqui.</p></div>
        )}
        <div className="grid max-w-3xl gap-5">
          {fila.map((o) => <QueueCard key={o.id} o={o} now={now} busy={act.isPending} onAccept={(id) => act.mutate({ a: 'accept', id })} />)}
        </div>
      </section>

      {feitas.length > 0 && (
        <section aria-label="Entregues" className="mt-12">
          <h2 className="mb-4 text-xl">Entregues <span className="chip">{feitas.length}</span></h2>
          <ul className="divide-y divide-sand-3 rounded-2xl bg-white shadow-card">
            {feitas.map((o) => <li key={o.id} className="flex items-center justify-between px-5 py-3 text-sm"><span><b>#{o.number}</b> · {o.neighborhood}</span><span className="text-leaf-deep">{timeAgo(o.history.at(-1)?.at ?? o.readyAt, now)}</span></li>)}
          </ul>
        </section>
      )}
    </>
  )
}
