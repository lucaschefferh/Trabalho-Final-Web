'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { brl } from '@/lib/money'
import { ordersService } from '@/lib/services'
import type { Order } from '@/lib/types'
import { useShell } from '../_components/AppShell'
import { useReorder } from '../_components/useReorder'
import { ErrorBox, Photo, StatusBadge } from '../_components/ui'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useConfirm } from '../_providers/confirm'

const TABS = [
  { id: 'ativos', label: 'Em andamento', test: (o: Order) => !['ENTREGUE', 'CANCELADO'].includes(o.status) },
  { id: 'concluidos', label: 'Concluídos', test: (o: Order) => o.status === 'ENTREGUE' },
  { id: 'cancelados', label: 'Cancelados', test: (o: Order) => o.status === 'CANCELADO' },
] as const

export default function PedidosPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['orders'], queryFn: ordersService.list })
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('ativos')
  const reorder = useReorder()
  const confirm = useConfirm()
  const { openBag } = useShell()
  const [notice, setNotice] = useState<string | null>(null)
  const again = (o: Order) => { const r = reorder(o); setNotice(r.skipped.length ? `Indisponível agora: ${r.skipped.join(', ')}.` : null); if (r.added) openBag() }
  const cancel = useMutation({ mutationFn: (id: string) => ordersService.cancel(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }) })

  if (q.isPending) return <p className="py-24 text-center text-muted">Carregando…</p>
  const current = TABS.find((t) => t.id === tab)!
  const list = (q.data ?? []).filter(current.test)

  return (
    <>
      <p className="eyebrow">Acompanhe</p>
      <h1 className="mb-8 text-4xl lg:text-5xl">Meus pedidos</h1>
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
      <TabsList aria-label="Situação dos pedidos">
        {TABS.map((t) => <TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={tab}>
      <ErrorBox error={cancel.error} />
      {notice && <p role="status" className="alert alert-info">{notice}</p>}
      {list.length === 0 && (
        <div className="card !p-12 text-center">
          <p className="mb-5 text-lg text-ink-soft">Nenhum pedido por aqui.</p>
          {tab === 'ativos' && <Link href="/" className="btn">Fazer um pedido</Link>}
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        {list.map((o) => {
          const first = o.lines[0]
          const canCancel = o.status === 'AGUARDANDO_PAGAMENTO' || o.status === 'PAGO'
          return (
            <article key={o.id} className="flex gap-5 rounded-[24px] bg-white p-5 shadow-card">
              <Link href={`/pedidos/${o.id}`} aria-label={`Pedido ${o.number}`} className="shrink-0"><Photo src={first?.imageUrl} className="h-32 w-28 rounded-2xl" /></Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/pedidos/${o.id}`} className="text-lg font-bold leading-tight text-ink no-underline">{first?.itemName}{o.lines.length > 1 && ` +${o.lines.length - 1}`}</Link>
                  <span className="text-lg font-bold text-brand">{brl(o.totalCents)}</span>
                </div>
                <p className="mt-1 text-sm text-muted">#{o.number} · {new Date(o.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                <div className="mt-2"><StatusBadge status={o.status} fulfillment={o.fulfillment} />{o.fulfillment === 'RETIRADA' && <span className="chip ml-2">Retirada na loja</span>}</div>
                <div className="mt-auto flex gap-2 pt-4">
                  <Link href={`/pedidos/${o.id}`} className="btn !h-9 !px-4 !text-sm">{o.status === 'AGUARDANDO_PAGAMENTO' ? 'Pagar' : 'Detalhes'}</Link>
                  {o.status === 'ENTREGUE' && o.reviews.length < (o.courierName ? 2 : 1) && <Link href={`/pedidos/${o.id}#avaliar`} className="btn !h-9 !px-4 !text-sm">Avaliar</Link>}
                  {o.status === 'ENTREGUE' && <button className="btn-soft !h-9 !px-4 !text-sm" onClick={() => again(o)}>Pedir de novo</button>}
                  {canCancel && <button className="btn-soft !h-9 !px-4 !text-sm" disabled={cancel.isPending} onClick={async () => { if (await confirm({ title: 'Cancelar este pedido?', confirmLabel: 'Cancelar pedido' })) cancel.mutate(o.id) }}>Cancelar</button>}
                </div>
              </div>
            </article>
          )
        })}
      </div>
      </TabsContent>
      </Tabs>
    </>
  )
}
