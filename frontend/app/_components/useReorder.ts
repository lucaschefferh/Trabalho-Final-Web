'use client'

import { useQuery } from '@tanstack/react-query'
import { storeService } from '@/lib/services'
import type { Order } from '@/lib/types'
import { useCart } from '../_providers/cart'

// "Pedir de novo": copia as linhas de um pedido anterior para a sacola.
// Itens que saíram do cardápio ou esgotaram são pulados e informados (o total é sempre recalculado pelo back).
export function useReorder() {
  const menu = useQuery({ queryKey: ['menu'], queryFn: storeService.menu })
  const cart = useCart()

  return (order: Order): { added: number; skipped: string[] } => {
    const items = menu.data?.items ?? []
    const skipped: string[] = []
    const lines = order.lines.flatMap((l) => {
      const item = items.find((i) => i.id === l.itemId)
      if (!item || !item.active || item.stock < l.quantity) { skipped.push(l.itemName); return [] }
      return [{
        itemId: l.itemId, quantity: l.quantity, choiceIds: l.choiceIds, addonIds: l.addonIds, removedIngredients: l.removedIngredients, note: l.note,
        name: l.itemName, imageUrl: l.imageUrl ?? item.imageUrl, estimatedUnitCents: l.unitPriceCents,
        summary: [...l.choices, ...l.addons.map((a) => `+ ${a}`), ...l.removedIngredients.map((r) => `sem ${r}`)],
      }]
    })
    if (lines.length) cart.addMany(lines)
    return { added: lines.length, skipped }
  }
}
