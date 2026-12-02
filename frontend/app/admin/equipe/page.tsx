'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { adminService } from '@/lib/services'
import type { StaffRole } from '@/lib/types'
import { type StaffForm, staffSchema } from '@/schemas/admin'
import { ErrorBox, Field, PasswordInput } from '../../_components/ui'
import { useAuth } from '../../_providers/auth'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

const ROLE: Record<StaffRole, string> = { COZINHEIRO: 'Cozinheiro', ENTREGADOR: 'Entregador', ADMIN: 'Administrador' }

export default function AdminEquipePage() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['admin', 'staff'], queryFn: adminService.staff })
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<StaffForm>({ resolver: zodResolver(staffSchema), defaultValues: { role: 'COZINHEIRO' } })
  const create = useMutation({ mutationFn: adminService.createStaff, onSuccess: () => { reset({ name: '', email: '', password: '', role: 'COZINHEIRO' }); qc.invalidateQueries({ queryKey: ['admin'] }) } })
  useClearErrorOnEdit(watch, [create])
  const toggle = useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => adminService.setStaffActive(id, active), onSettled: () => qc.invalidateQueries({ queryKey: ['admin'] }) })

  return (
    <>
      <h1 className="mb-2 text-4xl lg:text-5xl">Equipe</h1>
      <p className="mb-8 max-w-2xl text-ink-soft">Cozinheiros, entregadores e administradores são criados aqui; só clientes têm autocadastro. Desativar bloqueia o login sem apagar o histórico.</p>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <section>
          <ErrorBox error={toggle.error} />
          {q.isPending && <p className="py-16 text-center text-muted">Carregando…</p>}
          <ul className="space-y-3">
            {q.data?.map((u) => (
              <li key={u.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-white p-5 shadow-card ${u.active ? '' : 'opacity-60'}`}>
                <div className="min-w-0"><p className="font-bold">{u.name}{u.id === user?.id && <span className="ml-2 text-xs font-normal text-muted">(você)</span>}</p><p className="truncate text-sm text-muted">{u.email}</p></div>
                <div className="flex items-center gap-3"><span className="chip">{ROLE[u.role]}</span>
                  <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={u.active} disabled={u.id === user?.id} onChange={(e) => toggle.mutate({ id: u.id, active: e.target.checked })} aria-label={`${u.name} ativo`} />Ativo</label>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <form className="card !mb-0 lg:sticky lg:top-28" noValidate onSubmit={handleSubmit((v) => create.mutate(v))}>
          <h2 className="mb-4 text-xl">Novo usuário</h2>
          <Field label="Nome" error={errors.name?.message}><input autoComplete="off" {...register('name')} /></Field>
          <Field label="E-mail" error={errors.email?.message}><input type="email" autoComplete="off" {...register('email')} /></Field>
          <Field label="Senha inicial" error={errors.password?.message}><PasswordInput autoComplete="new-password" {...register('password')} /></Field>
          <Field label="Perfil"><select {...register('role')}>{(Object.keys(ROLE) as StaffRole[]).map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</select></Field>
          <ErrorBox error={create.error} />
          {create.isSuccess && <p role="status" className="alert alert-ok">Usuário criado.</p>}
          <button className="btn w-full" disabled={create.isPending}>{create.isPending ? 'Criando…' : 'Criar usuário'}</button>
        </form>
      </div>
    </>
  )
}
