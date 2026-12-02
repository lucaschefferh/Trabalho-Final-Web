'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { useState } from 'react'
import { brl } from '@/lib/money'
import { adminService } from '@/lib/services'
import { useEventStream } from '@/lib/useEventStream'
import { statusLabel } from '../_components/ui'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10) // data local, não UTC
const ago = (days: number) => iso(new Date(Date.now() - days * 864e5))
const PRESETS = [{ label: 'Hoje', days: 0 }, { label: '7 dias', days: 6 }, { label: '30 dias', days: 29 }]

function Bars({ rows, empty }: { rows: { label: string; value: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted">{empty}</p>
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{r.label}</span><b>{r.value}</b></div>
          <div className="h-2.5 rounded-full bg-sand-3" role="img" aria-label={`${r.label}: ${r.value}`}><div className="h-full rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export default function AdminResumoPage() {
  const qc = useQueryClient()
  const [from, setFrom] = useState(ago(29))
  const [to, setTo] = useState(ago(0))
  const q = useQuery({ queryKey: ['admin', 'report', from, to], queryFn: () => adminService.report(from, to) })
  useEventStream('/events/admin', () => qc.invalidateQueries({ queryKey: ['admin'] })) // números atualizam sozinhos

  const r = q.data
  const kpi = (label: string, value: string, hint?: string) => (
    <div className="rounded-[20px] bg-white p-6 shadow-card"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>{hint && <p className="mt-1 text-xs text-muted">{hint}</p>}</div>
  )

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl lg:text-5xl">Resumo</h1>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup type="single" aria-label="Período" value={PRESETS.find((p) => from === ago(p.days) && to === ago(0))?.label ?? ''}
            onValueChange={(v) => { const preset = PRESETS.find((p) => p.label === v); if (preset) { setFrom(ago(preset.days)); setTo(ago(0)) } }}>
            {PRESETS.map((p) => <ToggleGroupItem key={p.label} value={p.label}>{p.label}</ToggleGroupItem>)}
          </ToggleGroup>
          <input type="date" aria-label="De" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="!h-10 !w-auto !min-w-[11.5rem] !rounded-full" />
          <span className="text-muted">até</span>
          <input type="date" aria-label="Até" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className="!h-10 !w-auto !min-w-[11.5rem] !rounded-full" />
        </div>
      </div>

      {q.isPending && <p className="py-16 text-center text-muted">Calculando…</p>}
      {q.isError && <div className="alert alert-error">Não foi possível carregar o relatório.</div>}
      {r && (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-3">
            {kpi('Pedidos pagos', String(r.ordersCount))}
            {kpi('Faturamento', brl(r.revenueCents), 'Só pagamentos aprovados; cancelados e estornados não entram.')}
            {kpi('Ticket médio', brl(r.avgTicketCents))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card !mb-0"><h2 className="mb-4 text-xl">Pedidos por situação</h2>
              <Bars empty="Nenhum pedido no período." rows={Object.entries(r.byStatus).map(([s, v]) => ({ label: statusLabel[s as keyof typeof statusLabel], value: v as number }))} />
            </section>
            <section className="card !mb-0"><h2 className="mb-4 text-xl">Itens mais vendidos</h2>
              <Bars empty="Nenhuma venda no período." rows={r.topItems.map((i) => ({ label: i.name, value: i.quantity }))} />
            </section>
            <section className="card !mb-0"><h2 className="mb-4 text-xl">Uso de cupons</h2>
              {r.coupons.length === 0 ? <p className="py-6 text-center text-sm text-muted">Nenhum cupom usado no período.</p> : (
                <table className="w-full text-sm"><thead><tr className="text-left text-muted"><th className="pb-2 font-medium">Cupom</th><th className="pb-2 text-right font-medium">Usos</th><th className="pb-2 text-right font-medium">Desconto dado</th></tr></thead>
                  <tbody>{r.coupons.map((c) => <tr key={c.code} className="border-t border-sand-3"><td className="py-2 font-bold">{c.code}</td><td className="py-2 text-right">{c.uses}</td><td className="py-2 text-right">{brl(c.discountCents)}</td></tr>)}</tbody></table>
              )}
            </section>
            <section className="card !mb-0"><h2 className="mb-4 flex items-center gap-2 text-xl"><Star size={20} className="text-brand" />Avaliações</h2>
              {r.ratings.orderCount === 0 && r.ratings.couriers.length === 0
                ? <p className="py-6 text-center text-sm text-muted">Ainda sem avaliações. Elas aparecem aqui quando os clientes avaliarem pedidos e entregadores.</p>
                : <>
                    <p className="mb-3 text-sm">Pedidos: <b>{r.ratings.orderAvg?.toFixed(1)}</b> ({r.ratings.orderCount})</p>
                    <ul className="divide-y divide-sand-3">{r.ratings.couriers.map((c) => <li key={c.name} className="flex justify-between py-2 text-sm"><span>{c.name}</span><b>{c.avg.toFixed(1)} <span className="font-normal text-muted">({c.count})</span></b></li>)}</ul>
                  </>}
            </section>
          </div>
        </>
      )}
    </>
  )
}
