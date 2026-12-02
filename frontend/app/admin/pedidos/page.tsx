'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { brl } from '@/lib/money'
import { adminService } from '@/lib/services'
import type { OrderStatus } from '@/lib/types'
import { useEventStream } from '@/lib/useEventStream'
import { ErrorBox, StatusBadge, statusLabel } from '../../_components/ui'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useConfirm } from '../../_providers/confirm'

const STATUSES = Object.keys(statusLabel) as OrderStatus[]

export default function AdminPedidosPage() {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [status, setStatus] = useState<OrderStatus | undefined>()
  const q = useQuery({ queryKey: ['admin', 'orders', status], queryFn: () => adminService.orders(status) })
  useEventStream('/events/admin', () => qc.invalidateQueries({ queryKey: ['admin'] }))
  const cancel = useMutation({ mutationFn: adminService.cancelOrder, onSettled: () => qc.invalidateQueries({ queryKey: ['admin'] }) })

  return (
    <>
      <h1 className="mb-6 text-4xl lg:text-5xl">Pedidos</h1>
      {/* Valor vazio = clicaram no filtro já marcado: mantém a escolha. */}
      <ToggleGroup type="single" size="sm" aria-label="Filtrar por situação" className="mb-6 overflow-x-auto pb-1"
        value={status ?? 'TODOS'} onValueChange={(v) => v && setStatus(v === 'TODOS' ? undefined : (v as OrderStatus))}>
        <ToggleGroupItem value="TODOS">Todos</ToggleGroupItem>
        {STATUSES.map((s) => <ToggleGroupItem key={s} value={s}>{statusLabel[s]}</ToggleGroupItem>)}
      </ToggleGroup>
      <ErrorBox error={cancel.error} />
      {q.isPending && <p className="py-16 text-center text-muted">Carregando…</p>}
      {q.isSuccess && q.data.length === 0 && <div className="card !p-12 text-center text-muted">Nenhum pedido{status ? ` ${statusLabel[status].toLowerCase()}` : ''}.</div>}
      <ul className="space-y-3">
        {q.data?.map((o) => {
          const open = o.status !== 'ENTREGUE' && o.status !== 'CANCELADO'
          return (
            <li key={o.id} className="rounded-[20px] bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-bold">#{o.number} <span className="ml-2 align-middle"><StatusBadge status={o.status} fulfillment={o.fulfillment} /></span></p>
                  <p className="text-sm text-muted">{o.customerName} · {o.fulfillment === 'RETIRADA' ? 'Retirada na loja' : o.neighborhood} · {new Date(o.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}{o.courierName && ` · entregador: ${o.courierName}`}</p>
                </div>
                <div className="text-right"><p className="text-lg font-bold text-brand">{brl(o.totalCents)}</p><p className="text-xs text-muted">pagamento: {o.paymentStatus.toLowerCase()}{o.couponCode && ` · cupom ${o.couponCode}`}</p></div>
              </div>
              <p className="mt-3 text-sm text-ink-soft">{o.lines.map((l) => `${l.quantity}× ${l.itemName}`).join(' · ')}</p>
              {open && (
                <div className="mt-4 border-t border-sand-3 pt-4">
                  <button className="btn-danger !h-10 !px-5 !text-sm" disabled={cancel.isPending}
                    onClick={async () => { if (await confirm({ title: `Cancelar o pedido #${o.number}?`, description: o.paymentStatus === 'APROVADO' ? 'O pagamento será estornado e o estoque devolvido.' : undefined, confirmLabel: 'Cancelar pedido' })) cancel.mutate(o.id) }}>
                    {o.status === 'SAIU_PARA_ENTREGA' ? 'Cancelar (entrega em andamento)' : 'Cancelar pedido'}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
