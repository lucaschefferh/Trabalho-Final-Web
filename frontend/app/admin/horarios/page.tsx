'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { DAY_NAMES } from '@/lib/days'
import { adminService, storeService } from '@/lib/services'
import type { OpeningHour } from '@/lib/types'
import { ErrorBox } from '../../_components/ui'

const valid = (h: OpeningHour) => h.closed || (/^([01]\d|2[0-3]):[0-5]\d$/.test(h.open) && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.close) && h.open !== h.close)

function Editor({ initial }: { initial: OpeningHour[] }) {
  const qc = useQueryClient()
  const status = useQuery({ queryKey: ['store-status'], queryFn: storeService.status })
  const [hours, setHours] = useState(initial)
  const [saved, setSaved] = useState(false)
  const set = (day: number, patch: Partial<OpeningHour>) => { setHours((hs) => hs.map((h) => (h.day === day ? { ...h, ...patch } : h))); setSaved(false); save.reset() }
  const save = useMutation({
    mutationFn: () => adminService.saveHours(hours),
    onSuccess: () => { setSaved(true); qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['store-status'] }) },
  })
  const allOk = hours.every(valid)

  return (
    <>
      {status.data && <p className={`alert ${status.data.open ? 'alert-ok' : 'alert-error'}`}>Agora a loja está <b>{status.data.open ? 'aberta' : 'fechada'}</b>{status.data.message && ` — ${status.data.message}`}. Fuso: America/Sao_Paulo.</p>}
      <section className="card">
        <ul className="divide-y divide-sand-3">
          {[...hours].sort((a, b) => a.day - b.day).map((h) => (
            <li key={h.day} className="flex flex-wrap items-center gap-4 py-3">
              <span className="w-28 font-bold">{DAY_NAMES[h.day]}</span>
              <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={h.closed} onChange={(e) => set(h.day, { closed: e.target.checked })} aria-label={`${DAY_NAMES[h.day]} fechado`} />Fechado</label>
              {!h.closed && <>
                <label className="flex items-center gap-2 text-sm"><span className="text-muted">Abre</span><input type="time" value={h.open} onChange={(e) => set(h.day, { open: e.target.value })} className="!w-32 !py-2" aria-label={`${DAY_NAMES[h.day]} abertura`} /></label>
                <label className="flex items-center gap-2 text-sm"><span className="text-muted">Fecha</span><input type="time" value={h.close} onChange={(e) => set(h.day, { close: e.target.value })} className="!w-32 !py-2" aria-label={`${DAY_NAMES[h.day]} fechamento`} /></label>
                {h.close <= h.open && h.open !== h.close && <span className="chip">vira a meia-noite</span>}
                {!valid(h) && <span role="alert" className="text-xs font-semibold text-brand">Horário inválido (abertura e fechamento não podem ser iguais).</span>}
              </>}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">Fora do horário o cardápio continua visível, mas o cliente não consegue finalizar pedidos. Pedido já criado pode ser pago dentro dos 15 minutos.</p>
      </section>
      <ErrorBox error={save.error} />
      {saved && <p role="status" className="alert alert-ok">Horários salvos.</p>}
      <button className="btn" disabled={!allOk || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Salvando…' : 'Salvar horários'}</button>
    </>
  )
}

export default function AdminHorariosPage() {
  const q = useQuery({ queryKey: ['admin', 'hours'], queryFn: adminService.hours })
  return (
    <>
      <h1 className="mb-6 text-4xl lg:text-5xl">Horário de funcionamento</h1>
      {q.isPending && <p className="py-16 text-center text-muted">Carregando…</p>}
      {q.isError && <div className="alert alert-error">Não foi possível carregar os horários.</div>}
      {q.data && <Editor initial={q.data} />}
    </>
  )
}
