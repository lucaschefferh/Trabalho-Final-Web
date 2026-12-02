'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { brl, toCents, toReais } from '@/lib/money'
import { adminService } from '@/lib/services'
import type { Coupon, CouponInput } from '@/lib/types'
import { type CouponForm, couponSchema } from '@/schemas/admin'
import { Modal } from '../../_components/Modal'
import { ErrorBox, Field } from '../../_components/ui'
import { useConfirm } from '../../_providers/confirm'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
const situation = (c: Coupon) => {
  if (!c.active) return { label: 'Inativo', cls: 'bg-sand-3 text-muted' }
  if (c.used >= c.maxUses) return { label: 'Esgotado', cls: 'bg-sand-3 text-ink' }
  if (today() < c.startsAt) return { label: 'Agendado', cls: 'bg-sand-3 text-ink' }
  if (today() > c.expiresAt) return { label: 'Expirado', cls: 'bg-brand-soft text-brand-dark' }
  return { label: 'Vigente', cls: 'bg-leaf-soft text-leaf-deep' }
}
const describe = (c: Coupon) => [
  c.kind === 'PERCENT' ? `${c.value}%${c.capCents ? ` (teto ${brl(c.capCents)})` : ''}` : c.value > 0 ? brl(c.value) : null,
  c.freeShipping ? 'frete grátis' : null, c.minOrderCents ? `mín. ${brl(c.minOrderCents)}` : null,
].filter(Boolean).join(' · ')

function CouponEditor({ coupon, onClose }: { coupon?: Coupon; onClose: () => void }) {
  const qc = useQueryClient()
  const { register, handleSubmit, control, watch, formState: { errors } } = useForm<CouponForm>({
    resolver: zodResolver(couponSchema),
    defaultValues: coupon ? {
      code: coupon.code, kind: coupon.kind, value: coupon.kind === 'FIXED' ? toReais(coupon.value) : coupon.value, cap: coupon.capCents ? toReais(coupon.capCents) : undefined,
      minOrder: toReais(coupon.minOrderCents), freeShipping: coupon.freeShipping, startsAt: coupon.startsAt, expiresAt: coupon.expiresAt,
      maxUses: coupon.maxUses, maxUsesPerCustomer: coupon.maxUsesPerCustomer, active: coupon.active,
    } : { code: '', kind: 'PERCENT', value: 10, minOrder: 0, freeShipping: false, startsAt: today(), expiresAt: '', maxUses: 100, maxUsesPerCustomer: 1, active: true },
  })
  const kind = useWatch({ control, name: 'kind' })
  const save = useMutation({
    mutationFn: (f: CouponForm) => {
      const body: CouponInput = {
        code: f.code.trim().toUpperCase(), kind: f.kind, value: f.kind === 'FIXED' ? toCents(f.value) : f.value,
        capCents: f.kind === 'PERCENT' && f.cap && f.cap > 0 ? toCents(f.cap) : undefined, minOrderCents: toCents(f.minOrder), freeShipping: f.freeShipping,
        startsAt: f.startsAt, expiresAt: f.expiresAt, maxUses: f.maxUses, maxUsesPerCustomer: f.maxUsesPerCustomer, active: f.active,
      }
      return coupon ? adminService.updateCoupon(coupon.id, body) : adminService.createCoupon(body)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin'] }); onClose() },
  })
  useClearErrorOnEdit(watch, [save])

  return (
    <Modal title={coupon ? `Editar cupom ${coupon.code}` : 'Novo cupom'} onClose={onClose}
      footer={<div className="flex justify-end gap-3"><button type="button" className="btn-soft" onClick={onClose}>Cancelar</button><button form="coupon-form" className="btn" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar cupom'}</button></div>}>
      <form id="coupon-form" noValidate onSubmit={handleSubmit((f) => save.mutate(f))}>
        <Field label="Código" error={errors.code?.message}><input className="uppercase" placeholder="BEMVINDO10" {...register('code')} /></Field>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field label="Tipo de desconto"><select {...register('kind')}><option value="PERCENT">Percentual (%)</option><option value="FIXED">Valor fixo (R$)</option></select></Field>
          <Field label={kind === 'PERCENT' ? 'Percentual (1–100)' : 'Valor do desconto (R$)'} error={errors.value?.message}><input type="number" step={kind === 'PERCENT' ? 1 : 0.01} {...register('value', { valueAsNumber: true })} /></Field>
          {kind === 'PERCENT' && <Field label="Teto do desconto (R$, opcional)" error={errors.cap?.message}><input type="number" step="0.01" placeholder="sem teto" {...register('cap', { valueAsNumber: true })} /></Field>}
          <Field label="Pedido mínimo (R$)" error={errors.minOrder?.message}><input type="number" step="0.01" {...register('minOrder', { valueAsNumber: true })} /></Field>
          <Field label="Válido a partir de" error={errors.startsAt?.message}><input type="date" {...register('startsAt')} /></Field>
          <Field label="Válido até (inclusive)" error={errors.expiresAt?.message}><input type="date" {...register('expiresAt')} /></Field>
          <Field label="Limite total de usos" error={errors.maxUses?.message}><input type="number" {...register('maxUses', { valueAsNumber: true })} /></Field>
          <Field label="Limite por cliente" error={errors.maxUsesPerCustomer?.message}><input type="number" {...register('maxUsesPerCustomer', { valueAsNumber: true })} /></Field>
        </div>
        <label className="mb-3 flex cursor-pointer items-center gap-3"><input type="checkbox" {...register('freeShipping')} /><span className="font-semibold">Dá frete grátis</span></label>
        <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" {...register('active')} /><span className="font-semibold">Cupom ativo</span></label>
        <div className="mt-5"><ErrorBox error={save.error} /></div>
      </form>
    </Modal>
  )
}

export default function AdminCuponsPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin', 'coupons'], queryFn: adminService.coupons })
  const [editing, setEditing] = useState<Coupon | 'new' | null>(null)
  const confirm = useConfirm()
  const del = useMutation({ mutationFn: adminService.deleteCoupon, onSettled: () => qc.invalidateQueries({ queryKey: ['admin'] }) })

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl lg:text-5xl">Cupons</h1>
        <button className="btn" onClick={() => setEditing('new')}><Plus size={18} />Novo cupom</button>
      </div>
      <ErrorBox error={del.error} />
      {q.isPending && <p className="py-16 text-center text-muted">Carregando…</p>}
      {q.isSuccess && q.data.length === 0 && <div className="card !p-12 text-center text-muted">Nenhum cupom cadastrado.</div>}
      <ul className="space-y-3">
        {q.data?.map((c) => {
          const s = situation(c)
          return (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-white p-5 shadow-card">
              <div className="min-w-0">
                <p className="flex items-center gap-3 text-lg font-bold">{c.code}<span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${s.cls}`}>{s.label}</span></p>
                <p className="text-sm text-ink-soft">{describe(c)}</p>
                <p className="text-xs text-muted">{new Date(`${c.startsAt}T00:00`).toLocaleDateString('pt-BR')} a {new Date(`${c.expiresAt}T00:00`).toLocaleDateString('pt-BR')} · {c.used}/{c.maxUses} usos · até {c.maxUsesPerCustomer} por cliente</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-soft !h-10 !px-5 !text-sm" onClick={() => setEditing(c)}>Editar</button>
                <button className="btn-danger !h-10 !px-5 !text-sm" onClick={async () => { if (await confirm({ title: `Excluir o cupom ${c.code}?`, confirmLabel: 'Excluir' })) del.mutate(c.id) }}>Excluir</button>
              </div>
            </li>
          )
        })}
      </ul>
      {editing && <CouponEditor coupon={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  )
}
