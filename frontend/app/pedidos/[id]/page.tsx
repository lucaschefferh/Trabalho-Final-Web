'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bike, ChefHat, CheckCheck, Receipt, Store } from 'lucide-react'
import { useParams, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { brl } from '@/lib/money'
import { ordersService } from '@/lib/services'
import type { OrderStatus, PayInput } from '@/lib/types'
import { useShell } from '../../_components/AppShell'
import { PayForm } from '../../_components/PayForm'
import { ReviewSection } from '../../_components/ReviewSection'
import { useReorder } from '../../_components/useReorder'
import { ErrorBox, Photo, StatusBadge, statusText } from '../../_components/ui'
import { useConfirm } from '../../_providers/confirm'

function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const s = Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000))
  return <b className="text-brand">{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</b>
}

// Posição do entregador na barra (0–100%) e o ícone, por etapa. Substitui o mapa do kit (fora do escopo do PRD).
const PROGRESS: Partial<Record<OrderStatus, { at: number; Icon: typeof Bike }>> = {
  AGUARDANDO_PAGAMENTO: { at: 0, Icon: Receipt }, PAGO: { at: 8, Icon: Receipt }, EM_PREPARO: { at: 30, Icon: ChefHat },
  PRONTO: { at: 52, Icon: ChefHat }, SAIU_PARA_ENTREGA: { at: 76, Icon: Bike }, ENTREGUE: { at: 100, Icon: CheckCheck },
}

function PedidoContent() {
  const { id } = useParams<{ id: string }>()
  const refused = useSearchParams().get('pagamento') === 'recusado'
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['orders', id], queryFn: () => ordersService.get(id) })
  const [pay, setPay] = useState<PayInput>({ method: 'PIX' })
  const reorder = useReorder()
  const confirm = useConfirm()
  const { openBag } = useShell()
  const [notice, setNotice] = useState<string | null>(null)
  const done = () => qc.invalidateQueries({ queryKey: ['orders'] })
  const payM = useMutation({ mutationFn: () => ordersService.pay(id, pay), onSuccess: done })
  const cancelM = useMutation({ mutationFn: () => ordersService.cancel(id), onSuccess: done })

  if (q.isPending) return <p className="py-10 text-center font-light">Carregando…</p>
  if (q.isError) return <div className="alert alert-error">Pedido não encontrado.</div>
  const o = q.data
  const canCancel = o.status === 'AGUARDANDO_PAGAMENTO' || o.status === 'PAGO'
  const pickup = o.fulfillment === 'RETIRADA'
  // Na retirada o último passo é a loja, não a bicicleta.
  const prog = pickup && o.status === 'PRONTO' ? { at: 76, Icon: Store } : PROGRESS[o.status]

  return (
    <>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Acompanhamento</p>
          <h1 className="text-4xl lg:text-5xl">Pedido nº {String(o.number).padStart(7, '0')}</h1>
          <p className="mt-1 text-ink-soft">{new Date(o.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' })}</p>
        </div>
        <StatusBadge status={o.status} fulfillment={o.fulfillment} />
      </div>

      {pickup && o.status === 'PRONTO' && (
        <div role="status" className="alert alert-ok">Seu pedido está pronto! Retire em <b>{o.address.street}, {o.address.number} — {o.address.neighborhood}</b> e informe o número do pedido.</div>
      )}

      {prog && (
        <section aria-label="Andamento do pedido" className="card">
          <div className="relative mt-2 h-3 rounded-full bg-sand-3">
            <span className="absolute inset-y-0 left-0 rounded-full bg-brand transition-all" style={{ width: `${Math.max(prog.at, 4)}%` }} />
            <span className="absolute top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-white bg-brand text-white shadow-card" style={{ left: `clamp(22px, ${prog.at}%, calc(100% - 22px))` }}>
              <prog.Icon size={20} strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-5 flex justify-between text-sm font-semibold"><span className="text-brand">{o.status === 'ENTREGUE' ? (pickup ? 'Pedido retirado' : 'Pedido entregue') : statusText(o.status, o.fulfillment)}</span>{o.status !== 'ENTREGUE' && <span className="text-muted">Entregue</span>}</div>
        </section>
      )}

      <ReviewSection order={o} />

      {refused && o.status === 'AGUARDANDO_PAGAMENTO' && !payM.error && (
        <div className="alert alert-error" role="alert">O pagamento não foi aprovado. Tente novamente.</div>
      )}

      {o.status === 'AGUARDANDO_PAGAMENTO' && (
        <section className="card">
          <p className="mb-5">Pague em <Countdown to={o.expiresAt!} /> ou o pedido será cancelado automaticamente.</p>
          <PayForm onChange={setPay} />
          <ErrorBox error={payM.error} />
          <button className="btn mt-5 w-full" disabled={payM.isPending} onClick={() => payM.mutate()}>{payM.isPending ? 'Processando…' : `Pagar ${brl(o.totalCents)}`}</button>
        </section>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="card !mb-0">
          <h2 className="mb-2 text-xl">Itens do pedido</h2>
          <ul className="divide-y divide-sand-3">
            {o.lines.map((l, i) => (
              <li key={i} className="flex gap-4 py-4">
                <Photo src={l.imageUrl} className="h-20 w-20 shrink-0 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-bold leading-tight">{l.itemName}</p>
                  <p className="text-sm text-muted">{[...l.choices, ...l.addons.map((a) => `+ ${a}`), ...l.removedIngredients.map((r) => `sem ${r}`)].join(' · ')}{l.note && ` · Obs.: ${l.note}`}</p>
                  <p className="mt-0.5 text-sm text-ink-soft">{l.quantity}× {brl(l.unitPriceCents)}</p>
                </div>
                <span className="font-bold">{brl(l.unitPriceCents * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2">
            <div className="total-line"><span>Subtotal</span><span>{brl(o.subtotalCents)}</span></div>
            {o.discountCents > 0 && <div className="total-line !text-leaf"><span>Desconto ({o.couponCode})</span><span>− {brl(o.discountCents)}</span></div>}
            <div className="total-line"><span>{pickup ? 'Retirada na loja' : 'Entrega'}</span><span>{pickup || o.freeShipping ? <b className="text-leaf">{pickup ? 'Sem taxa' : 'Grátis'}</b> : brl(o.deliveryFeeCents)}</span></div>
            <div className="total-big"><span>Total</span><span>{brl(o.totalCents)}</span></div>
          </div>
          <p className="mt-4 rounded-xl bg-sand p-4 text-sm text-ink-soft">{pickup ? 'Retirada em' : 'Entrega em'} <b>{o.address.street}, {o.address.number} — {o.address.neighborhood}</b><br />Pagamento: {o.paymentStatus.toLowerCase()}</p>
        </section>

        <div>
          <section className="card">
            <h2 className="mb-4 text-xl">Histórico</h2>
            <ol className="m-0 list-none p-0">
              {o.history.map((h, i) => (
                <li key={i} className="relative border-l-2 border-sand-4 pb-4 pl-5 last:pb-0">
                  <span aria-hidden className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full ${i === o.history.length - 1 ? 'bg-brand' : 'bg-sand-4'}`} />
                  <b className="block text-[15px]">{statusText(h.to, o.fulfillment)}</b>
                  <span className="text-sm text-muted">{new Date(h.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                </li>
              ))}
            </ol>
          </section>
          {(o.status === 'ENTREGUE' || o.status === 'CANCELADO') && (
            <>
              {notice && <p role="status" className="alert alert-info">{notice}</p>}
              <button className="btn w-full" onClick={() => { const r = reorder(o); setNotice(r.skipped.length ? `Indisponível agora: ${r.skipped.join(', ')}.` : null); if (r.added) openBag() }}>Pedir de novo</button>
            </>
          )}
          {canCancel && (
            <>
              <ErrorBox error={cancelM.error} />
              <button className="btn-danger w-full" disabled={cancelM.isPending} onClick={async () => { if (await confirm({ title: 'Cancelar este pedido?', confirmLabel: 'Cancelar pedido' })) cancelM.mutate() }}>Cancelar pedido</button>
            </>
          )}
        </div>
      </div>
    </>
  )
}

export default function PedidoPage() {
  return <Suspense><PedidoContent /></Suspense>
}
