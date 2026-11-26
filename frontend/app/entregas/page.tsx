'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bike, CheckCircle2, MapPin, PackageCheck } from 'lucide-react'
import { brl } from '@/lib/money'
import { deliveryService } from '@/lib/services'
import type { DeliveryOrder } from '@/lib/types'
import { useEventStream } from '@/lib/useEventStream'
import { timeAgo, useNow } from '@/lib/useNow'
import { OrderLines } from '../_components/OrderLines'
import { ErrorBox } from '../_components/ui'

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

  const summary = (o: DeliveryOrder) => o.lines.reduce((s, l) => s + l.quantity, 0)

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
                  <div><p className="font-bold">{o.address?.street}, {o.address?.number}</p><p className="text-sm text-ink-soft">{o.address?.neighborhood} · CEP {o.address?.cep}</p><p className="mt-1 text-sm">Cliente: <b>{o.customerName}</b></p></div>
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {fila.map((o) => (
            <article key={o.id} className="flex flex-col rounded-[20px] bg-white p-5 shadow-card">
              <header className="mb-3 flex items-start justify-between gap-3"><h3 className="!mb-0 text-2xl">#{o.number}</h3><span className="chip">{timeAgo(o.readyAt, now)}</span></header>
              <p className="flex items-center gap-2 text-sm"><MapPin size={16} className="text-brand" /><b>{o.neighborhood}</b></p>
              <p className="mt-1 text-sm text-ink-soft">{summary(o)} {summary(o) === 1 ? 'item' : 'itens'} · {brl(o.totalCents)}</p>
              <p className="mt-1 truncate text-xs text-muted">{o.lines.map((l) => `${l.quantity}× ${l.itemName}`).join(', ')}</p>
              <div className="mt-auto pt-5"><button className="btn w-full" disabled={act.isPending} onClick={() => act.mutate({ a: 'accept', id: o.id })}>Aceitar entrega</button></div>
            </article>
          ))}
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
