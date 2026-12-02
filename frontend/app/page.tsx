'use client'

import { useQuery } from '@tanstack/react-query'
import { Plus, RotateCcw, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { brl } from '@/lib/money'
import { ordersService, storeService } from '@/lib/services'
import type { MenuItem, Order } from '@/lib/types'
import { useAuth } from './_providers/auth'
import { useCart } from './_providers/cart'
import { useShell } from './_components/AppShell'
import { ItemDialog } from './_components/ItemDialog'
import { useReorder } from './_components/useReorder'
import { Photo } from './_components/ui'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const isOff = (i: MenuItem) => !i.active || i.stock <= 0

// Padrão de apps de delivery: atalho de "pedir de novo" no topo, com poucos pedidos (não uma lista longa).
function ReorderRow({ onDone }: { onDone: () => void }) {
  const { user } = useAuth()
  const reorder = useReorder()
  const [notice, setNotice] = useState<string | null>(null)
  const orders = useQuery({ queryKey: ['orders'], queryFn: ordersService.list, enabled: user?.role === 'CLIENTE' })

  const recent = useMemo(() => {
    const seen = new Set<string>()
    return (orders.data ?? [])
      .filter((o) => o.status !== 'CANCELADO' && o.status !== 'AGUARDANDO_PAGAMENTO')
      .filter((o) => { const k = o.lines.map((l) => `${l.itemId}:${l.quantity}`).sort().join('|'); if (seen.has(k)) return false; seen.add(k); return true })
      .slice(0, 3)
  }, [orders.data])

  if (recent.length === 0) return null
  const go = (o: Order) => {
    const { added, skipped } = reorder(o)
    setNotice(skipped.length ? `Não foi possível repetir: ${skipped.join(', ')} (indisponível agora).` : null)
    if (added > 0) onDone()
  }
  return (
    <section aria-label="Peça de novo" className="mb-10">
      <h2 className="mb-4 text-xl">Peça de novo</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {recent.map((o) => (
          <article key={o.id} className="flex items-center gap-4 rounded-[20px] bg-white p-4 shadow-card">
            <Photo src={o.lines[0]?.imageUrl} className="h-16 w-16 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold leading-tight">{o.lines[0]?.itemName}{o.lines.length > 1 && ` +${o.lines.length - 1}`}</p>
              <p className="text-sm text-muted">{brl(o.totalCents)} · #{o.number}</p>
            </div>
            <button className="btn-soft !h-10 !px-4 !text-sm" onClick={() => go(o)} aria-label={`Pedir de novo o pedido ${o.number}`}><RotateCcw size={14} />Repetir</button>
          </article>
        ))}
      </div>
      {notice && <p role="status" className="alert alert-info">{notice}</p>}
    </section>
  )
}

export default function CardapioPage() {
  const menu = useQuery({ queryKey: ['menu'], queryFn: storeService.menu })
  const { search, setSearch, openBag } = useShell()
  const cart = useCart()
  const [selected, setSelected] = useState<MenuItem | null>(null)
  const [active, setActive] = useState<string | null>(null)

  const categories = menu.data?.categories
  const items = menu.data?.items
  const q = norm(search.trim())
  const sections = useMemo(
    () => (categories ?? [])
      .map((c) => ({ c, list: (items ?? []).filter((i) => i.categoryId === c.id && (!q || norm(`${i.name} ${i.description}`).includes(q))) }))
      .filter((s) => s.list.length > 0),
    [categories, items, q],
  )

  // Categoria ativa acompanha a rolagem (barra fixa com âncoras, como nos apps de delivery).
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(`cat-${s.c.id}`)).filter((e): e is HTMLElement => !!e)
    if (!els.length) return
    const io = new IntersectionObserver(
      (entries) => { const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (top) setActive(top.target.id.replace('cat-', '')) },
      { rootMargin: '-160px 0px -60% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [sections])

  if (menu.isPending) return <p className="py-24 text-center text-muted">Carregando cardápio…</p>
  if (menu.isError) return <div className="alert alert-error">Não foi possível carregar o cardápio.</div>

  // Item sem grupo obrigatório entra direto na sacola; os demais abrem a personalização.
  const quickAdd = (i: MenuItem) => {
    if (i.optionGroups.some((g) => g.min > 0)) return setSelected(i)
    cart.add({ itemId: i.id, quantity: 1, choiceIds: [], addonIds: [], removedIngredients: [], name: i.name, imageUrl: i.imageUrl, estimatedUnitCents: i.priceCents, summary: [] })
    openBag()
  }
  const goTo = (id: string) => { setActive(id); document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  return (
    <>
      <h1 className="text-4xl lg:text-5xl">Cardápio</h1>
      <p className="mb-8 mt-2 text-ink-soft">Escolha, personalize e acompanhe o pedido em tempo real.</p>

      <ReorderRow onDone={openBag} />

      {/* Barra fixa: categorias (âncoras) + busca */}
      <div className="sticky top-20 z-20 -mx-4 mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-sand-3 bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <nav aria-label="Categorias" className="max-w-full">
          {/* A marcação acompanha a rolagem; o clique rola até a seção (inclusive na já marcada). */}
          <ToggleGroup type="single" value={active ?? ''} className="overflow-x-auto">
            {sections.map(({ c }) => <ToggleGroupItem key={c.id} value={c.id} onClick={() => goTo(c.id)}>{c.name}</ToggleGroupItem>)}
          </ToggleGroup>
        </nav>
        <label className="relative block w-full sm:w-72">
          <span className="sr-only">Buscar no cardápio</span>
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar no cardápio" className="!h-10 !rounded-full !bg-sand-2 !pl-10" />
        </label>
      </div>

      {sections.length === 0 && <p className="py-16 text-center text-muted">Nenhum item encontrado para “{search}”.</p>}
      {sections.map(({ c, list }) => (
        <section key={c.id} id={`cat-${c.id}`} className="mb-12 scroll-mt-40">
          <h2 className="mb-5 text-2xl">{c.name}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((i) => {
              const off = isOff(i)
              const custom = i.optionGroups.length + i.addons.length + i.removableIngredients.length > 0
              return (
                <article key={i.id} className="flex flex-col overflow-hidden rounded-[24px] bg-white shadow-card">
                  <div className="relative">
                    <Photo src={i.imageUrl} className={`h-52 w-full ${off ? 'grayscale' : ''}`} />
                    {off && <span className="badge absolute left-3 top-3 !bg-charcoal !text-white">Esgotado</span>}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-xl font-semibold leading-snug tracking-tight">{i.name}</h3>
                      <span className="text-lg font-bold text-brand">{brl(i.priceCents)}</span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">{i.description}</p>
                    <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                      <span className="text-xs font-semibold text-muted">{off ? 'Indisponível no momento' : custom ? 'Personalizável' : ''}</span>
                      <span className="flex items-center gap-2">
                        {custom && !off && <button onClick={() => setSelected(i)} className="btn-white !h-9 !text-xs !shadow-none ring-1 ring-sand-4">Personalizar</button>}
                        <button disabled={off} onClick={() => quickAdd(i)} aria-label={`Adicionar ${i.name}`} className="grid h-9 w-9 place-items-center rounded-full bg-brand text-white transition hover:bg-brand-dark disabled:opacity-40"><Plus size={18} strokeWidth={2.5} /></button>
                      </span>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ))}

      {selected && <ItemDialog item={selected} onClose={() => setSelected(null)} onAdded={openBag} />}
    </>
  )
}
