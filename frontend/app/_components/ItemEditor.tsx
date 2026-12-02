'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useFieldArray, useForm, type Control, type UseFormRegister, type FieldErrors } from 'react-hook-form'
import { toCents, toReais } from '@/lib/money'
import { adminService } from '@/lib/services'
import type { Category, MenuItem, MenuItemInput } from '@/lib/types'
import { type ItemForm, itemSchema } from '@/schemas/admin'
import { Modal } from './Modal'
import { ErrorBox, Field } from './ui'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

const toForm = (i?: MenuItem): ItemForm => i ? {
  name: i.name, description: i.description, categoryId: i.categoryId, price: toReais(i.priceCents), stock: i.stock, active: i.active, imageUrl: i.imageUrl ?? '',
  removable: i.removableIngredients.join('\n'),
  addons: i.addons.map((a) => ({ refId: a.id, name: a.name, price: toReais(a.priceCents) })),
  groups: i.optionGroups.map((g) => ({ refId: g.id, name: g.name, min: g.min, max: g.max, choices: g.choices.map((c) => ({ refId: c.id, name: c.name, price: toReais(c.priceCents) })) })),
} : { name: '', description: '', categoryId: '', price: 0, stock: 0, active: true, imageUrl: '', removable: '', addons: [], groups: [] }

// API usa centavos e ids; o formulário usa reais e `refId` (o `id` é reservado pelo useFieldArray).
export const toInput = (f: ItemForm): MenuItemInput => ({
  name: f.name.trim(), description: f.description.trim(), categoryId: f.categoryId, priceCents: toCents(f.price), stock: f.stock, active: f.active,
  imageUrl: f.imageUrl.trim() || undefined,
  removableIngredients: f.removable.split('\n').map((s) => s.trim()).filter(Boolean),
  addons: f.addons.map((a) => ({ id: a.refId ?? '', name: a.name.trim(), priceCents: toCents(a.price) })),
  optionGroups: f.groups.map((g) => ({ id: g.refId ?? '', name: g.name.trim(), min: g.min, max: g.max, choices: g.choices.map((c) => ({ id: c.refId ?? '', name: c.name.trim(), priceCents: toCents(c.price) })) })),
})

function Choices({ control, register, index, errors }: { control: Control<ItemForm>; register: UseFormRegister<ItemForm>; index: number; errors: FieldErrors<ItemForm> }) {
  const { fields, append, remove } = useFieldArray({ control, name: `groups.${index}.choices` })
  const ge = errors.groups?.[index]
  return (
    <div className="mt-3 space-y-2">
      {fields.map((f, i) => (
        <div key={f.id} className="flex items-start gap-2">
          <div className="flex-1"><input aria-label="Nome da escolha" placeholder="Escolha (ex.: Ao ponto)" {...register(`groups.${index}.choices.${i}.name`)} />{ge?.choices?.[i]?.name && <span role="alert" className="text-xs text-brand">{ge.choices[i]!.name!.message}</span>}</div>
          <div className="w-28"><input aria-label="Acréscimo em reais" type="number" step="0.01" placeholder="+ R$" {...register(`groups.${index}.choices.${i}.price`, { valueAsNumber: true })} />{ge?.choices?.[i]?.price && <span role="alert" className="text-xs text-brand">{ge.choices[i]!.price!.message}</span>}</div>
          <button type="button" className="mt-2.5 text-muted hover:text-brand" aria-label="Remover escolha" onClick={() => remove(i)}><Trash2 size={16} /></button>
        </div>
      ))}
      {ge?.choices?.root && <span role="alert" className="text-xs text-brand">{ge.choices.root.message}</span>}
      {ge?.choices?.message && <span role="alert" className="text-xs text-brand">{ge.choices.message}</span>}
      <button type="button" className="btn-link text-sm" onClick={() => append({ name: '', price: 0 })}>+ Adicionar escolha</button>
    </div>
  )
}

export function ItemEditor({ item, categories, onClose }: { item?: MenuItem; categories: Category[]; onClose: () => void }) {
  const qc = useQueryClient()
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<ItemForm>({ resolver: zodResolver(itemSchema), defaultValues: toForm(item) })
  const addons = useFieldArray({ control, name: 'addons' })
  const groups = useFieldArray({ control, name: 'groups' })
  const save = useMutation({
    mutationFn: (f: ItemForm) => (item ? adminService.updateItem(item.id, toInput(f)) : adminService.createItem(toInput(f))),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['menu'] }); onClose() },
  })
  useClearErrorOnEdit(watch, [save])

  return (
    <Modal wide title={item ? `Editar: ${item.name}` : 'Novo item'} onClose={onClose}
      footer={<div className="flex items-center justify-end gap-3"><button type="button" className="btn-soft" onClick={onClose}>Cancelar</button><button form="item-form" className="btn" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar item'}</button></div>}>
      <form id="item-form" noValidate onSubmit={handleSubmit((f) => save.mutate(f))}>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field label="Nome" error={errors.name?.message}><input {...register('name')} /></Field>
          <Field label="Categoria" error={errors.categoryId?.message}><select {...register('categoryId')}><option value="">Selecione…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Preço (R$)" error={errors.price?.message}><input type="number" step="0.01" {...register('price', { valueAsNumber: true })} /></Field>
          <Field label="Estoque (unidades)" error={errors.stock?.message}><input type="number" step="1" {...register('stock', { valueAsNumber: true })} /></Field>
        </div>
        <Field label="Descrição" error={errors.description?.message}><textarea rows={2} {...register('description')} /></Field>
        <Field label="Imagem (URL ou caminho)" error={errors.imageUrl?.message}><input placeholder="/food/burger-classic.jpg" {...register('imageUrl')} /></Field>
        <label className="mb-6 flex cursor-pointer items-center gap-3"><input type="checkbox" {...register('active')} /><span className="font-semibold">Item ativo (aparece no cardápio)</span></label>

        <Field label="Ingredientes que o cliente pode retirar (um por linha, sem custo)"><textarea rows={3} placeholder={'Cebola\nPicles'} {...register('removable')} /></Field>

        <fieldset className="mb-8"><legend className="mb-3 text-lg font-bold">Adicionais pagos</legend>
          <div className="space-y-2">
            {addons.fields.map((f, i) => (
              <div key={f.id} className="flex items-start gap-2">
                <div className="flex-1"><input aria-label="Nome do adicional" placeholder="Adicional (ex.: Bacon)" {...register(`addons.${i}.name`)} />{errors.addons?.[i]?.name && <span role="alert" className="text-xs text-brand">{errors.addons[i]!.name!.message}</span>}</div>
                <div className="w-28"><input aria-label="Preço do adicional" type="number" step="0.01" placeholder="R$" {...register(`addons.${i}.price`, { valueAsNumber: true })} />{errors.addons?.[i]?.price && <span role="alert" className="text-xs text-brand">{errors.addons[i]!.price!.message}</span>}</div>
                <button type="button" className="mt-2.5 text-muted hover:text-brand" aria-label="Remover adicional" onClick={() => addons.remove(i)}><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
          <button type="button" className="btn-link mt-3 text-sm" onClick={() => addons.append({ name: '', price: 0 })}>+ Adicionar adicional</button>
        </fieldset>

        <fieldset><legend className="mb-1 text-lg font-bold">Grupos de opções</legend>
          <p className="mb-3 text-sm text-muted">Ex.: “Ponto da carne” (mín. 1, máx. 1) ou “Molho extra” (mín. 0, máx. 2). Mínimo 1 torna a escolha obrigatória.</p>
          <div className="space-y-4">
            {groups.fields.map((g, i) => (
              <div key={g.id} className="rounded-2xl bg-sand p-4">
                <div className="flex items-start gap-2">
                  <div className="flex-1"><input aria-label="Nome do grupo" placeholder="Nome do grupo" {...register(`groups.${i}.name`)} />{errors.groups?.[i]?.name && <span role="alert" className="text-xs text-brand">{errors.groups[i]!.name!.message}</span>}</div>
                  <div className="w-20"><input aria-label="Mínimo" type="number" placeholder="mín" {...register(`groups.${i}.min`, { valueAsNumber: true })} />{errors.groups?.[i]?.min && <span role="alert" className="text-xs text-brand">{errors.groups[i]!.min!.message}</span>}</div>
                  <div className="w-20"><input aria-label="Máximo" type="number" placeholder="máx" {...register(`groups.${i}.max`, { valueAsNumber: true })} />{errors.groups?.[i]?.max && <span role="alert" className="text-xs text-brand">{errors.groups[i]!.max!.message}</span>}</div>
                  <button type="button" className="mt-2.5 text-muted hover:text-brand" aria-label="Remover grupo" onClick={() => groups.remove(i)}><Trash2 size={16} /></button>
                </div>
                <Choices control={control} register={register} index={i} errors={errors} />
              </div>
            ))}
          </div>
          <button type="button" className="btn-soft mt-4 !h-10 !text-sm" onClick={() => groups.append({ name: '', min: 1, max: 1, choices: [{ name: '', price: 0 }] })}><Plus size={16} />Adicionar grupo</button>
        </fieldset>
        <div className="mt-6"><ErrorBox error={save.error} /></div>
      </form>
    </Modal>
  )
}
