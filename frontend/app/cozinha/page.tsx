'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChefHat, Clock, Flame, History, Store, User } from 'lucide-react'
import { kitchenService } from '@/lib/services'
import type { KitchenHistoryOrder, KitchenOrder } from '@/lib/types'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useEventStream } from '@/lib/useEventStream'
import { minutesSince, timeAgo, useNow } from '@/lib/useNow'
import { OrderLines } from '../_components/OrderLines'
import { ErrorBox, StatusBadge } from '../_components/ui'
import { useConfirm } from '../_providers/confirm'

const LATE_MIN = 10 // acima disso o pedido fica em destaque: está esperando demais

type Action = 'start' | 'ready' | 'cancel' | 'handover'

function Ticket({ o, now, onAction, busy }: { o: KitchenOrder; now: number; onAction: (a: Action, id: string) => void; busy: boolean }) {
  const preparing = o.status === 'EM_PREPARO'
  // Retirada pronta espera o cliente: conta desde que ficou pronta, e a ação é entregar no balcão.
  const waiting = o.status === 'PRONTO'
  const readyAt = o.history.findLast((h) => h.to === 'PRONTO')?.at ?? o.paidAt
  const since = waiting ? readyAt : o.paidAt
  const late = !waiting && minutesSince(o.paidAt, now) >= LATE_MIN
  const pickup = o.fulfillment === 'RETIRADA'
  const confirm = useConfirm()
  return (
    <article className={`rounded-[20px] bg-white p-5 shadow-card ${late && !preparing ? 'ring-2 ring-brand' : ''}`}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="!mb-0 text-2xl">#{o.number}</h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted"><User size={14} />{o.customerName}{pickup && <span className="chip ml-1 inline-flex items-center gap-1"><Store size={12} />Retirada</span>}</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${late ? 'bg-brand text-white' : 'bg-sand-2 text-ink-soft'}`}>
          {late ? <Flame size={14} /> : <Clock size={14} />}{waiting ? 'pronto ' : ''}{timeAgo(since, now)}
        </span>
      </header>
      <OrderLines lines={o.lines} />
      <footer className="mt-5 flex gap-2 border-t border-sand-3 pt-4">
        {waiting
          ? <button className="btn flex-1" disabled={busy} onClick={() => onAction('handover', o.id)}>Entregue ao cliente</button>
          : preparing
            ? <button className="btn flex-1" disabled={busy} onClick={() => onAction('ready', o.id)}>{pickup ? 'Pronto para retirada' : 'Marcar como pronto'}</button>
            : <button className="btn flex-1" disabled={busy} onClick={() => onAction('start', o.id)}>Iniciar preparo</button>}
        <button className="btn-soft !px-5" disabled={busy} onClick={async () => { if (await confirm({ title: `Cancelar o pedido #${o.number}?`, description: 'O cliente será estornado.', confirmLabel: 'Cancelar pedido' })) onAction('cancel', o.id) }}>Cancelar</button>
      </footer>
    </article>
  )
}

// Últimos pedidos atendidos: um resumo por linha, sem ações (o que saiu da fila não se mexe daqui).
function HistoryTab({ now }: { now: number }) {
  const q = useQuery({ queryKey: ['kitchen', 'history'], queryFn: kitchenService.history })
  if (q.isPending) return <p className="py-16 text-center text-muted">Carregando histórico…</p>
  if (q.isError) return <ErrorBox error={q.error} />
  if (q.data.length === 0) return (
    <div className="card !p-14 text-center"><History size={40} strokeWidth={1.2} className="mx-auto mb-4 text-muted" /><p className="text-lg font-semibold">Nenhum pedido atendido ainda</p><p className="text-sm text-muted">Os últimos 20 pedidos que saírem da fila aparecem aqui.</p></div>
  )
  return (
    <ul aria-label="Últimos pedidos atendidos" className="space-y-3">
      {q.data.map((o: KitchenHistoryOrder) => (
        <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white p-4 shadow-card">
          <b className="w-16 text-xl">#{o.number}</b>
          <span className="flex w-28 items-center gap-1.5 text-sm text-muted"><User size={14} />{o.customerName}</span>
          <span className="min-w-0 flex-1 basis-60 text-[15px] text-ink-soft">{o.lines.map((l) => `${l.quantity}× ${l.itemName}`).join(', ')}</span>
          <StatusBadge status={o.status} fulfillment={o.fulfillment} />{o.fulfillment === 'RETIRADA' && <span className="chip">Retirada</span>}
          <span className="w-24 text-right text-sm text-muted">{timeAgo(o.statusChangedAt, now)}</span>
        </li>
      ))}
    </ul>
  )
}

export default function CozinhaPage() {
  const qc = useQueryClient()
  const now = useNow()
  const q = useQuery({ queryKey: ['kitchen'], queryFn: kitchenService.list })
  // Tempo real (PRD RF6): pedido pago aparece sem recarregar a página.
  useEventStream('/events/kitchen', () => qc.invalidateQueries({ queryKey: ['kitchen'] }))

  const act = useMutation({
    mutationFn: ({ a, id }: { a: Action; id: string }) => kitchenService[a](id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['kitchen'] }), // também em erro: outra tela pode ter mudado o pedido
  })
  const onAction = (a: Action, id: string) => act.mutate({ a, id })

  const list = q.data ?? []
  const novos = list.filter((o) => o.status === 'PAGO')
  const emPreparo = list.filter((o) => o.status === 'EM_PREPARO')
  const aguardando = list.filter((o) => o.status === 'PRONTO') // só retirada chega aqui

  return (
    <>
      <p className="eyebrow">Painel da cozinha</p>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl lg:text-5xl">Cozinha</h1>
        <p className="flex items-center gap-2 text-sm font-semibold text-leaf"><span className="h-2 w-2 animate-pulse rounded-full bg-leaf" />Ao vivo · {novos.length} {novos.length === 1 ? 'novo' : 'novos'} · {emPreparo.length} em preparo{aguardando.length > 0 && ` · ${aguardando.length} aguardando retirada`}</p>
      </div>
      <Tabs defaultValue="fila" className="!gap-6">
        <TabsList aria-label="Seções da cozinha">
          <TabsTrigger value="fila">Fila</TabsTrigger>
          <TabsTrigger value="historico"><History size={16} />Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="fila">
          <ErrorBox error={act.error} />
          {q.isPending && <p className="py-16 text-center text-muted">Carregando pedidos…</p>}
          {q.isSuccess && list.length === 0 && (
            <div className="card !p-14 text-center"><ChefHat size={40} strokeWidth={1.2} className="mx-auto mb-4 text-muted" /><p className="text-lg font-semibold">Nenhum pedido na fila</p><p className="text-sm text-muted">Novos pedidos pagos aparecem aqui automaticamente.</p></div>
          )}
          {list.length > 0 && (
            <div className="grid items-start gap-8 lg:grid-cols-2">
              <section aria-label="Novos pedidos">
                <h2 className="mb-4 flex items-center gap-2 text-xl">Novos pedidos <span className="chip">{novos.length}</span></h2>
                <div className="space-y-4">{novos.map((o) => <Ticket key={o.id} o={o} now={now} onAction={onAction} busy={act.isPending} />)}{novos.length === 0 && <p className="rounded-2xl bg-sand p-6 text-center text-sm text-muted">Nada aguardando.</p>}</div>
              </section>
              <section aria-label="Em preparo">
                <h2 className="mb-4 flex items-center gap-2 text-xl">Em preparo <span className="chip">{emPreparo.length}</span></h2>
                <div className="space-y-4">{emPreparo.map((o) => <Ticket key={o.id} o={o} now={now} onAction={onAction} busy={act.isPending} />)}{emPreparo.length === 0 && <p className="rounded-2xl bg-sand p-6 text-center text-sm text-muted">Nada em preparo.</p>}</div>
              </section>
            </div>
          )}
        {aguardando.length > 0 && (
          <section aria-label="Aguardando retirada" className="mt-8">
            <h2 className="mb-4 flex items-center gap-2 text-xl"><Store size={20} className="text-brand" />Aguardando retirada <span className="chip">{aguardando.length}</span></h2>
            <div className="grid items-start gap-4 md:grid-cols-2">{aguardando.map((o) => <Ticket key={o.id} o={o} now={now} onAction={onAction} busy={act.isPending} />)}</div>
          </section>
        )}
        </TabsContent>
        <TabsContent value="historico"><HistoryTab now={now} /></TabsContent>
      </Tabs>
    </>
  )
}
