'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { brl, toReais } from '@/lib/money'
import { adminService } from '@/lib/services'
import type { MenuItem } from '@/lib/types'
import { ItemEditor, toInput } from '../../_components/ItemEditor'
import { ErrorBox, Photo } from '../../_components/ui'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useConfirm } from '../../_providers/confirm'

// Reaproveita o conversor do editor: monta o corpo do PUT a partir do item atual, mudando só um campo.
const asInput = (i: MenuItem, patch: Partial<MenuItem>) => {
  const m = { ...i, ...patch }
  return toInput({
    name: m.name, description: m.description, categoryId: m.categoryId, price: toReais(m.priceCents), stock: m.stock, active: m.active, imageUrl: m.imageUrl ?? '',
    removable: m.removableIngredients.join('\n'),
    addons: m.addons.map((a) => ({ refId: a.id, name: a.name, price: toReais(a.priceCents) })),
    groups: m.optionGroups.map((g) => ({ refId: g.id, name: g.name, min: g.min, max: g.max, choices: g.choices.map((c) => ({ refId: c.id, name: c.name, price: toReais(c.priceCents) })) })),
  })
}

function StockInput({ item, onSave }: { item: MenuItem; onSave: (n: number) => void }) {
  const [v, setV] = useState(String(item.stock))
  const commit = () => { const n = Number(v); if (Number.isInteger(n) && n >= 0 && n !== item.stock) onSave(n); else setV(String(item.stock)) }
  return <input aria-label={`Estoque de ${item.name}`} type="number" min={0} step={1} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} className="!w-24 !py-2 text-center" />
}

export default function AdminCardapioPage() {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const q = useQuery({ queryKey: ['admin', 'menu'], queryFn: adminService.menu })
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null)
  const [cat, setCat] = useState<string | null>(null)
  const [newCat, setNewCat] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['menu'] }) }

  const patchItem = useMutation({ mutationFn: ({ i, patch }: { i: MenuItem; patch: Partial<MenuItem> }) => adminService.updateItem(i.id, asInput(i, patch)), onSettled: refresh })
  const addCat = useMutation({ mutationFn: adminService.createCategory, onSuccess: () => { setNewCat(null); refresh() } })
  const renameCat = useMutation({ mutationFn: ({ id, name }: { id: string; name: string }) => adminService.renameCategory(id, name), onSuccess: () => { setRenaming(null); refresh() } })
  const delCat = useMutation({ mutationFn: adminService.deleteCategory, onSuccess: () => { setCat(null); refresh() } })

  if (q.isPending) return <p className="py-16 text-center text-muted">Carregando…</p>
  if (q.isError) return <div className="alert alert-error">Não foi possível carregar o cardápio.</div>
  const { categories, items } = q.data
  const visible = items.filter((i) => !cat || i.categoryId === cat)
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? '—'

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl lg:text-5xl">Cardápio e estoque</h1>
        <button className="btn" onClick={() => setEditing('new')}><Plus size={18} />Novo item</button>
      </div>

      <section aria-label="Categorias" className="mb-6 rounded-2xl bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup type="single" size="sm" aria-label="Filtrar por categoria" className="flex-wrap"
            value={cat ?? 'TODAS'} onValueChange={(v) => v && setCat(v === 'TODAS' ? null : v)}>
          <ToggleGroupItem value="TODAS">Todas</ToggleGroupItem>
          {categories.map((c) => renaming?.id === c.id ? (
            <form key={c.id} className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); renameCat.mutate(renaming) }}>
              <input autoFocus aria-label="Novo nome da categoria" value={renaming.name} onChange={(e) => setRenaming({ id: c.id, name: e.target.value })} className="!h-9 !w-40 !rounded-full !py-0" />
              <button className="icon-btn !h-9 !w-9" aria-label="Salvar nome"><Check size={16} /></button>
            </form>
          ) : (
            <span key={c.id} className="inline-flex items-center gap-1">
              <ToggleGroupItem value={c.id}>{c.name}</ToggleGroupItem>
              {cat === c.id && <>
                <button className="icon-btn !h-9 !w-9" aria-label={`Renomear ${c.name}`} onClick={() => setRenaming({ id: c.id, name: c.name })}><Pencil size={14} /></button>
                <button className="icon-btn !h-9 !w-9" aria-label={`Excluir ${c.name}`} onClick={async () => { if (await confirm({ title: `Excluir a categoria "${c.name}"?`, confirmLabel: 'Excluir' })) delCat.mutate(c.id) }}><Trash2 size={14} /></button>
              </>}
            </span>
          ))}
          </ToggleGroup>
          {newCat === null
            ? <button className="btn-link ml-2 text-sm" onClick={() => setNewCat('')}>+ Nova categoria</button>
            : <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); addCat.mutate(newCat) }}>
                <input autoFocus aria-label="Nome da nova categoria" placeholder="Nome" value={newCat} onChange={(e) => setNewCat(e.target.value)} className="!h-9 !w-44 !rounded-full !py-0" />
                <button className="icon-btn !h-9 !w-9" aria-label="Criar categoria"><Check size={16} /></button>
              </form>}
        </div>
        <ErrorBox error={addCat.error ?? renameCat.error ?? delCat.error} />
      </section>

      <ErrorBox error={patchItem.error} />
      <div className="overflow-hidden rounded-[20px] bg-white shadow-card">
        <div className="hidden grid-cols-[1fr_160px_110px_100px_130px] gap-4 border-b border-sand-3 px-5 py-3 text-xs font-bold uppercase tracking-wide text-muted lg:grid"><span>Item</span><span>Categoria</span><span>Preço</span><span className="text-center">Estoque</span><span className="text-right">Ativo / ação</span></div>
        <ul className="divide-y divide-sand-3">
          {visible.map((i) => (
            <li key={i.id} className={`grid items-center gap-4 px-5 py-4 lg:grid-cols-[1fr_160px_110px_100px_130px] ${i.active ? '' : 'bg-sand/60'}`}>
              <div className="flex items-center gap-3"><Photo src={i.imageUrl} className={`h-14 w-14 shrink-0 rounded-xl ${i.active ? '' : 'grayscale'}`} /><div className="min-w-0"><p className="font-bold leading-tight">{i.name}</p><p className="truncate text-xs text-muted">{i.optionGroups.length} grupo(s) · {i.addons.length} adicional(is){i.stock === 0 && <b className="ml-2 text-brand">ESGOTADO</b>}</p></div></div>
              <span className="chip w-fit">{catName(i.categoryId)}</span>
              <b>{brl(i.priceCents)}</b>
              <StockInput key={`${i.id}-${i.stock}`} item={i} onSave={(n) => patchItem.mutate({ i, patch: { stock: n } })} />
              <div className="flex items-center justify-end gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={i.active} onChange={(e) => patchItem.mutate({ i, patch: { active: e.target.checked } })} aria-label={`${i.name} ativo`} /></label>
                <button className="btn-soft !h-9 !px-4 !text-sm" onClick={() => setEditing(i)}>Editar</button>
              </div>
            </li>
          ))}
        </ul>
        {visible.length === 0 && <p className="p-12 text-center text-muted">Nenhum item nesta categoria.</p>}
      </div>
      {editing && <ItemEditor item={editing === 'new' ? undefined : editing} categories={categories} onClose={() => setEditing(null)} />}
    </>
  )
}
