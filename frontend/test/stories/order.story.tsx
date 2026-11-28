import { useState } from 'react'
import { ItemDialog } from '@/app/_components/ItemDialog'
import { OrderLines } from '@/app/_components/OrderLines'
import { PayForm } from '@/app/_components/PayForm'
import { CartProvider, useCart } from '@/app/_providers/cart'
import type { MenuItem, OrderLine, PayInput } from '@/lib/types'

export const Linhas = () => {
  const line: OrderLine = {
    itemId: 'i1', choiceIds: [], addonIds: [], itemName: 'Smash Clássico', quantity: 2, unitPriceCents: 3200,
    choices: ['Ao ponto'], addons: ['Bacon'], removedIngredients: ['Cebola'], note: 'molho à parte',
  }
  return <OrderLines lines={[line]} />
}

export const Pagamento = () => {
  const [pay, setPay] = useState<PayInput>({ method: 'PIX' })
  return <><PayForm onChange={setPay} /><output>{JSON.stringify(pay)}</output></>
}

const item: MenuItem = {
  id: 'i1', categoryId: 'c1', name: 'Smash Clássico', description: 'Dois smash patties.', priceCents: 2800, stock: 3, active: true,
  optionGroups: [{ id: 'g1', name: 'Ponto da carne', min: 1, max: 1, choices: [{ id: 'o2', name: 'Ao ponto', priceCents: 0 }] }],
  addons: [{ id: 'a1', name: 'Bacon', priceCents: 400 }],
  removableIngredients: ['Cebola'],
}
const Sacola = () => <output>{JSON.stringify(useCart().lines)}</output>
export const Personalizacao = () => {
  const [open, setOpen] = useState(true)
  return <CartProvider>{open && <ItemDialog item={item} onClose={() => setOpen(false)} />}<Sacola /></CartProvider>
}
