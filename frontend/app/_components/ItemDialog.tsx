'use client'

import { Check, ShoppingBag, X } from 'lucide-react'
import { useState } from 'react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { brl } from '@/lib/money'
import type { MenuItem } from '@/lib/types'
import { useCart, type CartLine } from '../_providers/cart'
import { Photo, Stepper } from './ui'

// Seção da personalização: título + dica + selo "Obrigatório", como nas seções do kit.
function Section({ title, hint, required, children }: { title: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <fieldset className="mb-8 border-0 p-0">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div><legend className="text-lg font-bold tracking-tight">{title}</legend>{hint && <p className="text-sm text-ink-soft">{hint}</p>}</div>
        {required && <span className="rounded-full bg-sand-3 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-ink-soft">Obrigatório</span>}
      </div>
      {children}
    </fieldset>
  )
}

interface Props {
  item: MenuItem
  onClose: () => void
  onAdded?: () => void // ex.: abrir a sacola depois de adicionar
  editing?: CartLine   // se presente, a janela edita este item da sacola em vez de adicionar outro
}

export function ItemDialog({ item, onClose, onAdded, editing }: Props) {
  const cart = useCart()
  const returnFocus = useReturnFocus()
  // Estado inicial: vazio ao adicionar; vindo da linha da sacola ao editar.
  const [choices, setChoices] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(item.optionGroups.map((g) => [g.id, g.choices.filter((c) => editing?.choiceIds.includes(c.id)).map((c) => c.id)])),
  ) // groupId -> choiceIds
  const [addons, setAddons] = useState<string[]>(editing?.addonIds ?? [])
  const [removed, setRemoved] = useState<string[]>(editing?.removedIngredients ?? [])
  const [note, setNote] = useState(editing?.note ?? '')
  const [qty, setQty] = useState(editing?.quantity ?? 1)

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const pickChoice = (gid: string, cid: string, max: number) =>
    setChoices((s) => {
      const cur = s[gid] ?? []
      if (max === 1) return { ...s, [gid]: [cid] } // escolha única
      if (cur.includes(cid)) return { ...s, [gid]: cur.filter((x) => x !== cid) }
      return cur.length >= max ? s : { ...s, [gid]: [...cur, cid] }
    })

  const choiceIds = Object.values(choices).flat()
  const selChoices = item.optionGroups.flatMap((g) => g.choices).filter((c) => choiceIds.includes(c.id))
  const selAddons = item.addons.filter((a) => addons.includes(a.id))
  const unit = item.priceCents + selChoices.reduce((s, c) => s + c.priceCents, 0) + selAddons.reduce((s, a) => s + a.priceCents, 0)
  const missing = item.optionGroups.find((g) => (choices[g.id]?.length ?? 0) < g.min)

  const submit = () => {
    const line = {
      itemId: item.id, quantity: qty, choiceIds, addonIds: addons, removedIngredients: removed, note: note.trim() || undefined,
      name: item.name, imageUrl: item.imageUrl, estimatedUnitCents: unit,
      summary: [...selChoices.map((c) => c.name), ...selAddons.map((a) => `+ ${a.name}`), ...removed.map((r) => `sem ${r}`)],
    }
    if (editing) cart.replace(editing.key, line)
    else cart.add(line)
    onClose()
    onAdded?.()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} onCloseAutoFocus={returnFocus} className="max-w-2xl">
        <div className="flex-1 overflow-auto">
          <div className="relative">
            <Photo src={item.imageUrl} className="h-60 w-full" />
            <DialogClose className="icon-btn absolute right-4 top-4 !bg-white" aria-label="Fechar"><X size={18} /></DialogClose>
            <span className="badge absolute bottom-4 left-4">{item.stock <= 10 ? `Restam ${item.stock}` : 'Disponível agora'}</span>
          </div>
          <div className="p-6 sm:p-8">
            <div className="mb-8 flex items-start justify-between gap-4">
              <div><DialogTitle className="mb-1 text-3xl font-bold tracking-[-0.02em]">{item.name}</DialogTitle><DialogDescription className="text-base leading-relaxed text-ink-soft">{item.description}</DialogDescription></div>
              <span className="text-2xl font-bold text-brand">{brl(item.priceCents)}</span>
            </div>

            {item.optionGroups.map((g) => (
              <Section key={g.id} title={g.name} required={g.min > 0} hint={g.max > 1 ? `Escolha até ${g.max}` : g.min > 0 ? 'Escolha uma opção' : 'Opcional'}>
                <div className="grid gap-3 sm:grid-cols-3">
                  {g.choices.map((c) => {
                    const on = choices[g.id]?.includes(c.id) ?? false
                    return (
                      <label key={c.id} className={`relative flex cursor-pointer flex-col justify-between rounded-xl p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${on ? 'bg-charcoal text-white' : 'bg-sand text-ink hover:bg-sand-2'}`}>
                        <input type={g.max === 1 ? 'radio' : 'checkbox'} name={g.id} className="sr-only" checked={on} onChange={() => pickChoice(g.id, c.id, g.max)} />
                        <span className="flex items-start justify-between gap-2"><b className="text-[15px] leading-tight">{c.name}</b>{on && <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand"><Check size={12} strokeWidth={3.5} /></span>}</span>
                        <span className={`mt-4 text-sm font-semibold ${on ? 'text-white' : 'text-ink-soft'}`}>{c.priceCents > 0 ? `+ ${brl(c.priceCents)}` : 'Incluso'}</span>
                      </label>
                    )
                  })}
                </div>
              </Section>
            ))}

            {item.addons.length > 0 && (
              <Section title="Adicionais" hint="Eleve o sabor do seu prato">
                <div className="grid gap-3 sm:grid-cols-2">
                  {item.addons.map((a) => (
                    <label key={a.id} className="flex cursor-pointer items-center gap-3 rounded-xl bg-sand p-4 transition hover:bg-sand-2">
                      <input type="checkbox" checked={addons.includes(a.id)} onChange={() => setAddons(toggle(addons, a.id))} />
                      <span className="flex-1 text-[15px] font-semibold">{a.name}</span>
                      <span className="text-sm font-semibold text-ink-soft">+ {brl(a.priceCents)}</span>
                    </label>
                  ))}
                </div>
              </Section>
            )}

            {item.removableIngredients.length > 0 && (
              <Section title="Retirar ingredientes" hint="Sem custo">
                <div className="flex flex-wrap gap-2">
                  {item.removableIngredients.map((r) => {
                    const on = removed.includes(r)
                    return (
                      <label key={r} className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${on ? 'bg-brand text-white' : 'bg-sand-3 text-ink-soft hover:bg-sand-4'}`}>
                        <input type="checkbox" className="sr-only" checked={on} onChange={() => setRemoved(toggle(removed, r))} />Sem {r.toLowerCase()}
                      </label>
                    )
                  })}
                </div>
              </Section>
            )}

            <label className="block">
              <span className="mb-2 block text-lg font-bold tracking-tight">Observações da cozinha</span>
              <textarea rows={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: molho à parte, alergia a gergelim…" />
            </label>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 border-t border-sand-3 bg-white p-4 sm:px-8">
          <Stepper value={qty} onChange={setQty} min={1} max={item.stock} />
          <button className="btn flex-1" disabled={!!missing} onClick={submit}>
            <ShoppingBag size={18} />{missing ? `Escolha: ${missing.name}` : `${editing ? 'Salvar alterações' : 'Adicionar ao pedido'} · ${brl(unit * qty)}`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
