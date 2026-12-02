'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Mail, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { meService, storeService } from '@/lib/services'
import type { Address } from '@/lib/types'
import { type AddressEditForm, addressEditSchema, type ProfileForm, profileSchema } from '@/schemas/auth'
import { ChangePasswordForm } from '../_components/ChangePasswordForm'
import { ErrorBox, Field } from '../_components/ui'
import { useConfirm } from '../_providers/confirm'
import { useAuth } from '../_providers/auth'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

function ProfileSection() {
  const { user, updateUser } = useAuth()
  const { register, handleSubmit, reset, watch, formState: { errors, isDirty } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema), defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' },
  })
  const m = useMutation({
    mutationFn: meService.updateProfile,
    onSuccess: (u) => { updateUser(u); reset({ name: u.name, phone: u.phone ?? '' }) },
  })
  useClearErrorOnEdit(watch, [m])
  return (
    <section className="rounded-2xl bg-sand p-6">
      <h2 className="mb-4 text-xl">Dados pessoais</h2>
      <form noValidate onSubmit={handleSubmit((v) => m.mutate(v))}>
        <Field label="Nome" error={errors.name?.message}><input autoComplete="name" {...register('name')} /></Field>
        <Field label="Telefone" error={errors.phone?.message}><input placeholder="(45) 90000-0000" autoComplete="tel" {...register('phone')} /></Field>
        <p className="mb-4 flex items-center gap-1.5 text-sm text-muted"><Mail size={14} />{user?.email} <span>(o e-mail é o seu login e não pode ser alterado)</span></p>
        <ErrorBox error={m.error} />
        {m.isSuccess && !isDirty && <p role="status" className="alert mb-3">Dados atualizados.</p>}
        <button className="btn" disabled={m.isPending || !isDirty}>{m.isPending ? 'Salvando…' : 'Salvar alterações'}</button>
      </form>
    </section>
  )
}

function PasswordSection() {
  const { logout } = useAuth()
  const router = useRouter()
  // O back-end encerra todas as sessões ao trocar a senha: a pessoa entra de novo com a nova.
  return <ChangePasswordForm onChanged={async () => { await logout(); router.push('/login') }} />
}

function AddressForm({ address, onDone }: { address?: Address; onDone: () => void }) {
  const qc = useQueryClient()
  const hoods = useQuery({ queryKey: ['neighborhoods'], queryFn: storeService.neighborhoods })
  const { register, handleSubmit, watch, formState: { errors } } = useForm<AddressEditForm>({
    resolver: zodResolver(addressEditSchema),
    defaultValues: address ? { ...address, complement: address.complement ?? '' } : {},
  })
  const m = useMutation({
    mutationFn: (v: AddressEditForm) => {
      const body = { ...v, complement: v.complement || undefined }
      return address ? meService.updateAddress(address.id, body) : meService.addAddress(body)
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['addresses'] }); onDone() },
  })
  useClearErrorOnEdit(watch, [m])
  return (
    <form noValidate onSubmit={handleSubmit((v) => m.mutate(v))} className="rounded-xl bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="CEP" error={errors.cep?.message}><input placeholder="85892-000" {...register('cep')} /></Field>
        <Field label="Bairro" error={errors.neighborhood?.message}>
          <select {...register('neighborhood')}>
            <option value="">Selecione…</option>
            {hoods.data?.map((h) => <option key={h.name}>{h.name}</option>)}
          </select>
        </Field>
        <Field label="Rua" error={errors.street?.message}><input {...register('street')} /></Field>
        <Field label="Número" error={errors.number?.message}><input {...register('number')} /></Field>
      </div>
      <Field label="Complemento (opcional)" error={errors.complement?.message}><input {...register('complement')} /></Field>
      <ErrorBox error={m.error} />
      <div className="flex gap-3">
        <button className="btn" disabled={m.isPending}>{m.isPending ? 'Salvando…' : 'Salvar endereço'}</button>
        <button type="button" className="btn-soft" onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}

function AddressesSection() {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const list = useQuery({ queryKey: ['addresses'], queryFn: meService.addresses })
  // `null` = nada aberto; 'new' = formulário de criação; id = endereço em edição.
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const remove = useMutation({
    mutationFn: meService.removeAddress,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  })
  const ask = async (a: Address) => {
    if (await confirm({ title: 'Remover este endereço?', description: 'Pedidos já feitos não são afetados.', confirmLabel: 'Remover' })) remove.mutate(a.id)
  }
  return (
    <section className="rounded-2xl bg-sand p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl">Endereços de entrega</h2>
        {editing !== 'new' && <button className="btn-link inline-flex items-center gap-1 text-sm" onClick={() => setEditing('new')}><Plus size={16} />Novo endereço</button>}
      </div>
      {list.isLoading && <p className="text-sm text-muted">Carregando…</p>}
      {list.data?.length === 0 && editing !== 'new' && <p className="text-sm text-muted">Nenhum endereço cadastrado.</p>}
      <ul className="space-y-3">
        {list.data?.map((a) => editing === a.id ? (
          <li key={a.id}><AddressForm address={a} onDone={() => setEditing(null)} /></li>
        ) : (
          <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl bg-white p-4">
            <div className="flex min-w-0 gap-3">
              <MapPin size={20} className="mt-0.5 shrink-0 text-brand" />
              <div className="min-w-0 text-[15px]">
                <p className="font-semibold">{a.street}, {a.number}{a.complement ? ` · ${a.complement}` : ''}</p>
                <p className="text-sm text-muted">{a.neighborhood} · CEP {a.cep}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-3">
              <button aria-label={`Editar endereço ${a.street}, ${a.number}`} className="text-muted hover:text-brand" onClick={() => setEditing(a.id)}><Pencil size={18} /></button>
              <button aria-label={`Remover endereço ${a.street}, ${a.number}`} className="text-muted hover:text-brand" onClick={() => ask(a)}><Trash2 size={18} /></button>
            </div>
          </li>
        ))}
        {editing === 'new' && <li><AddressForm onDone={() => setEditing(null)} /></li>}
      </ul>
      <ErrorBox error={remove.error} />
    </section>
  )
}

export default function ConfiguracoesPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="eyebrow">Minha conta</p>
        <h1 className="text-4xl">Configurações</h1>
      </div>
      <ProfileSection />
      <PasswordSection />
      <AddressesSection />
    </div>
  )
}
