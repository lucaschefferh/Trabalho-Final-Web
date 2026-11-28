'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChefHat, Clock, Flame } from 'lucide-react'
import { kitchenService } from '@/lib/services'
import type { KitchenOrder } from '@/lib/types'
import { useEventStream } from '@/lib/useEventStream'
import { minutesSince, timeAgo, useNow } from '@/lib/useNow'
import { OrderLines } from '../_components/OrderLines'
import { ErrorBox } from '../_components/ui'
import { useConfirm } from '../_providers/confirm'

const LATE_MIN = 10 // acima disso o pedido fica em destaque: está esperando demais

function Ticket({ o, now, onAction, busy }: { o: KitchenOrder; now: number; onAction: (a: 'start' | 'ready' | 'cancel', id: string) => void; busy: boolean }) {
  const late = minutesSince(o.paidAt, now) >= LATE_MIN
  const preparing = o.status === 'EM_PREPARO'
  const confirm = useConfirm()
  return (
    <article className={`rounded-[20px] bg-white p-5 shadow-card ${late && !preparing ? 'ring-2 ring-brand' : ''}`}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <h3 className="!mb-0 text-2xl">#{o.number}</h3>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${late ? 'bg-brand text-white' : 'bg-sand-2 text-ink-soft'}`}>
          {late ? <Flame size={14} /> : <Clock size={14} />}{timeAgo(o.paidAt, now)}
        </span>
      </header>
      <OrderLines lines={o.lines} />
      <footer className="mt-5 flex gap-2 border-t border-sand-3 pt-4">
        {preparing
          ? <button className="btn flex-1" disabled={busy} onClick={() => onAction('ready', o.id)}>Marcar como pronto</button>
          : <button className="btn flex-1" disabled={busy} onClick={() => onAction('start', o.id)}>Iniciar preparo</button>}
        <button className="btn-soft !px-5" disabled={busy} onClick={async () => { if (await confirm({ title: `Cancelar o pedido #${o.number}?`, description: 'O cliente será estornado.', confirmLabel: 'Cancelar pedido' })) onAction('cancel', o.id) }}>Cancelar</button>
      </footer>
    </article>
  )
}

export default function CozinhaPage() {
  const qc = useQueryClient()
  const now = useNow()
  const q = useQuery({ queryKey: ['kitchen'], queryFn: kitchenService.list })
  // Tempo real (PRD RF6): pedido pago aparece sem recarregar a página.
  useEventStream('/events/kitchen', () => qc.invalidateQueries({ queryKey: ['kitchen'] }))

  const act = useMutation({
    mutationFn: ({ a, id }: { a: 'start' | 'ready' | 'cancel'; id: string }) => kitchenService[a](id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['kitchen'] }), // também em erro: outra tela pode ter mudado o pedido
  })
  const onAction = (a: 'start' | 'ready' | 'cancel', id: string) => act.mutate({ a, id })

  const list = q.data ?? []
  const novos = list.filter((o) => o.status === 'PAGO')
  const emPreparo = list.filter((o) => o.status === 'EM_PREPARO')

  return (
    <>
      <p className="eyebrow">Painel da cozinha</p>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl lg:text-5xl">Cozinha</h1>
        <p className="flex items-center gap-2 text-sm font-semibold text-leaf"><span className="h-2 w-2 animate-pulse rounded-full bg-leaf" />Ao vivo · {novos.length} {novos.length === 1 ? 'novo' : 'novos'} · {emPreparo.length} em preparo</p>
      </div>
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
    </>
  )
}
