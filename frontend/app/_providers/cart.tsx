'use client'

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import type { OrderLineInput } from '@/lib/types'

// A linha guarda dados só para EXIBIÇÃO (nome, resumo, preço estimado).
// O total oficial vem sempre do back via /orders/quote (PRD RF3).
export interface CartLine extends OrderLineInput {
  key: string
  name: string
  imageUrl?: string
  summary: string[]
  estimatedUnitCents: number
}
interface CartState {
  lines: CartLine[]
  add: (l: Omit<CartLine, 'key'>) => void
  setQty: (key: string, qty: number) => void
  remove: (key: string) => void
  replace: (key: string, l: Omit<CartLine, 'key'>) => void // editar um item da sacola mantendo a posição
  addMany: (ls: Omit<CartLine, 'key'>[]) => void
  clear: () => void
  count: number
}

// O carrinho vive no localStorage. useSyncExternalStore lê dele sem divergir do HTML do servidor:
// no servidor (e na hidratação) o snapshot é '[]'; no cliente passa a valer o conteúdo salvo.
const KEY = 'delivery-cart'
const EMPTY = '[]'
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  window.addEventListener('storage', cb) // outra aba alterou o carrinho
  return () => { listeners.delete(cb); window.removeEventListener('storage', cb) }
}
const readRaw = () => localStorage.getItem(KEY) ?? EMPTY
const parse = (raw: string): CartLine[] => { try { return JSON.parse(raw) } catch { return [] } } // corrompido: vazio
const write = (lines: CartLine[]) => { localStorage.setItem(KEY, JSON.stringify(lines)); listeners.forEach((l) => l()) }
const update = (fn: (cur: CartLine[]) => CartLine[]) => write(fn(parse(readRaw())))

const CartContext = createContext<CartState | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, readRaw, () => EMPTY)
  const lines = useMemo(() => parse(raw), [raw])

  const value = useMemo<CartState>(() => ({
    lines,
    add: (l) => update((cur) => [...cur, { ...l, key: crypto.randomUUID() }]),
    setQty: (key, qty) => update((cur) => qty <= 0 ? cur.filter((l) => l.key !== key) : cur.map((l) => l.key === key ? { ...l, quantity: qty } : l)),
    remove: (key) => update((cur) => cur.filter((l) => l.key !== key)),
    replace: (key, l) => update((cur) => cur.map((x) => (x.key === key ? { ...l, key } : x))),
    addMany: (ls) => update((cur) => [...cur, ...ls.map((l) => ({ ...l, key: crypto.randomUUID() }))]),
    clear: () => write([]),
    count: lines.reduce((s, l) => s + l.quantity, 0),
  }), [lines])
  return <CartContext value={value}>{children}</CartContext>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart fora do CartProvider')
  return ctx
}
