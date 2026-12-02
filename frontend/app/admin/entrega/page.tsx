'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Plus, Store, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { brl, toCents, toReais } from '@/lib/money'
import { adminService } from '@/lib/services'
import type { DeliverySettings } from '@/lib/types'
import { ErrorBox } from '../../_components/ui'

// Edição em estado local; "Salvar" envia tudo de uma vez (faixas e bairros precisam ser coerentes entre si).
type Pickup = { cep: string; neighborhood: string; street: string; number: string; complement: string; instructions: string }
type Draft = { free: string; pickup: Pickup; bands: { upToKm: string; fee: string }[]; zones: { id: string; name: string; km: string; cepPrefix: string }[] }
const toDraft = (d: DeliverySettings): Draft => ({
  free: String(toReais(d.freeShippingMinCents)),
  pickup: { cep: d.pickup.cep, neighborhood: d.pickup.neighborhood, street: d.pickup.street, number: d.pickup.number, complement: d.pickup.complement ?? '', instructions: d.pickup.instructions ?? '' },
  bands: d.bands.map((b) => ({ upToKm: String(b.upToKm), fee: String(toReais(b.feeCents)) })),
  zones: d.zones.map((z) => ({ id: z.id, name: z.name, km: String(z.km), cepPrefix: z.cepPrefix ?? '' })),
})
const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))

function Editor({ initial }: { initial: DeliverySettings }) {
  const qc = useQueryClient()
  const [d, setD] = useState<Draft>(() => toDraft(initial))
  const [saved, setSaved] = useState(false)
  const edit = (fn: (x: Draft) => Draft) => { setD(fn); setSaved(false); save.reset() }

  const bands = d.bands.map((b) => ({ upToKm: num(b.upToKm), feeCents: Number.isNaN(num(b.fee)) ? NaN : toCents(num(b.fee)) }))
  const lastKm = Math.max(0, ...bands.map((b) => b.upToKm).filter((n) => !Number.isNaN(n)))
  const errors: string[] = []
  if (!(num(d.free) >= 0)) errors.push('Informe o valor mínimo do frete grátis.')
  if (bands.some((b) => !(b.upToKm > 0) || !(b.feeCents >= 0))) errors.push('Toda faixa precisa de distância maior que 0 e taxa sem valor negativo.')
  else if (bands.some((b, i) => i > 0 && b.upToKm <= bands[i - 1].upToKm)) errors.push('As distâncias das faixas devem ser crescentes.')
  if (d.zones.some((z) => !z.name.trim() || !(num(z.km) >= 0))) errors.push('Todo bairro precisa de nome e distância (km).')
  if (!d.pickup.street.trim() || !d.pickup.number.trim() || !d.pickup.neighborhood.trim()) errors.push('Informe rua, número e bairro do endereço de retirada.')
  else if (!/^\d{5}-?\d{3}$/.test(d.pickup.cep)) errors.push('CEP de retirada inválido (ex.: 85892-000).')
  if (new Set(d.zones.map((z) => z.name.trim().toLowerCase())).size !== d.zones.length) errors.push('Há bairros com o mesmo nome.')

  const save = useMutation({
    mutationFn: () => adminService.saveDelivery({
      freeShippingMinCents: toCents(num(d.free)), bands,
      pickup: { cep: d.pickup.cep.trim(), neighborhood: d.pickup.neighborhood.trim(), street: d.pickup.street.trim(), number: d.pickup.number.trim(), complement: d.pickup.complement.trim() || undefined, instructions: d.pickup.instructions.trim() || undefined },
      zones: d.zones.map((z) => ({ id: z.id, name: z.name.trim(), km: num(z.km), cepPrefix: z.cepPrefix.trim() || undefined })),
    }),
    onSuccess: () => { setSaved(true); qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['store-status'] }); qc.invalidateQueries({ queryKey: ['neighborhoods'] }) },
  })
  const cell = '!py-2 !text-[15px]'

  return (
    <>
      <section className="card">
        <h2 className="mb-1 text-xl">Frete grátis</h2>
        <p className="mb-4 text-sm text-muted">Pedidos com subtotal (já com o desconto do cupom) a partir deste valor não pagam entrega.</p>
        <label className="block max-w-xs"><span className="label">Valor mínimo (R$)</span><input type="number" step="0.01" value={d.free} onChange={(e) => edit((x) => ({ ...x, free: e.target.value }))} className={cell} /></label>
      </section>

      <section className="card">
        <h2 className="mb-1 flex items-center gap-2 text-xl"><Store size={20} className="text-brand" />Retirada na loja</h2>
        <p className="mb-4 text-sm text-muted">Onde o cliente retira o pedido. Aparece no checkout e no e-mail de &quot;pedido pronto&quot;. Retirada não paga taxa de entrega.</p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {([['street', 'Rua'], ['number', 'Número'], ['neighborhood', 'Bairro'], ['cep', 'CEP'], ['complement', 'Complemento (opcional)']] as const).map(([k, label]) => (
            <label key={k} className="mb-3 block"><span className="label">{label}</span><input value={d.pickup[k]} onChange={(e) => edit((x) => ({ ...x, pickup: { ...x.pickup, [k]: e.target.value } }))} className={cell} /></label>
          ))}
        </div>
        <label className="block"><span className="label">Orientações para a retirada (opcional)</span><textarea rows={2} maxLength={300} value={d.pickup.instructions} onChange={(e) => edit((x) => ({ ...x, pickup: { ...x.pickup, instructions: e.target.value } }))} className={cell} /></label>
      </section>

      <section className="card">
        <h2 className="mb-1 text-xl">Faixas de taxa por distância</h2>
        <p className="mb-4 text-sm text-muted">A taxa vale até a distância indicada. Pedidos além da última faixa são recusados.</p>
        <div className="space-y-2">
          {d.bands.map((b, i) => (
            <div key={i} className="flex flex-wrap items-center gap-3">
              <span className="w-16 text-sm text-muted">Até</span>
              <input aria-label="Distância em km" type="number" step="0.5" value={b.upToKm} onChange={(e) => edit((x) => ({ ...x, bands: x.bands.map((y, j) => j === i ? { ...y, upToKm: e.target.value } : y) }))} className={`!w-28 ${cell}`} /><span className="text-sm text-muted">km</span>
              <span className="ml-3 text-sm text-muted">taxa R$</span><input aria-label="Taxa em reais" type="number" step="0.01" value={b.fee} onChange={(e) => edit((x) => ({ ...x, bands: x.bands.map((y, j) => j === i ? { ...y, fee: e.target.value } : y) }))} className={`!w-32 ${cell}`} />
              <button className="text-muted hover:text-brand" aria-label="Remover faixa" onClick={() => edit((x) => ({ ...x, bands: x.bands.filter((_, j) => j !== i) }))}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
        <button className="btn-link mt-3 text-sm" onClick={() => edit((x) => ({ ...x, bands: [...x.bands, { upToKm: '', fee: '' }] }))}><Plus size={14} className="mr-1 inline" />Adicionar faixa</button>
      </section>

      <section className="card">
        <h2 className="mb-1 text-xl">Bairros atendidos</h2>
        <p className="mb-4 text-sm text-muted">Cada bairro tem uma distância até a loja; é ela que define a faixa da taxa.</p>
        <div className="space-y-2">
          {d.zones.map((z, i) => {
            const out = num(z.km) > lastKm
            return (
              <div key={z.id || i} className="flex flex-wrap items-center gap-3">
                <input aria-label="Nome do bairro" placeholder="Bairro" value={z.name} onChange={(e) => edit((x) => ({ ...x, zones: x.zones.map((y, j) => j === i ? { ...y, name: e.target.value } : y) }))} className={`!w-56 ${cell}`} />
                <input aria-label="Distância em km" type="number" step="0.1" value={z.km} onChange={(e) => edit((x) => ({ ...x, zones: x.zones.map((y, j) => j === i ? { ...y, km: e.target.value } : y) }))} className={`!w-24 ${cell}`} /><span className="text-sm text-muted">km</span>
                <input aria-label="Prefixo do CEP" placeholder="CEP (prefixo)" value={z.cepPrefix} onChange={(e) => edit((x) => ({ ...x, zones: x.zones.map((y, j) => j === i ? { ...y, cepPrefix: e.target.value } : y) }))} className={`!w-36 ${cell}`} />
                {out && <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand"><AlertTriangle size={14} />fora das faixas: não recebe entrega</span>}
                <button className="text-muted hover:text-brand" aria-label={`Remover ${z.name || 'bairro'}`} onClick={() => edit((x) => ({ ...x, zones: x.zones.filter((_, j) => j !== i) }))}><Trash2 size={16} /></button>
              </div>
            )
          })}
        </div>
        <button className="btn-link mt-3 text-sm" onClick={() => edit((x) => ({ ...x, zones: [...x.zones, { id: '', name: '', km: '', cepPrefix: '' }] }))}><Plus size={14} className="mr-1 inline" />Adicionar bairro</button>
      </section>

      {errors.length > 0 && <ul role="alert" className="alert alert-error list-disc pl-8">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <ErrorBox error={save.error} />
      {saved && <p role="status" className="alert alert-ok">Configurações de entrega salvas. Frete grátis a partir de {brl(toCents(num(d.free)))}.</p>}
      <button className="btn" disabled={errors.length > 0 || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Salvando…' : 'Salvar alterações'}</button>
    </>
  )
}

export default function AdminEntregaPage() {
  const q = useQuery({ queryKey: ['admin', 'delivery'], queryFn: adminService.delivery })
  return (
    <>
      <h1 className="mb-6 text-4xl lg:text-5xl">Entrega</h1>
      {q.isPending && <p className="py-16 text-center text-muted">Carregando…</p>}
      {q.isError && <div className="alert alert-error">Não foi possível carregar as configurações.</div>}
      {q.data && <Editor initial={q.data} />}
    </>
  )
}
