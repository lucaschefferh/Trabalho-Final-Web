'use client'

import { BarChart3, Clock, ClipboardList, Tag, Truck, UtensilsCrossed, Users } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/admin', label: 'Resumo', icon: BarChart3 },
  { href: '/admin/pedidos', label: 'Pedidos', icon: ClipboardList },
  { href: '/admin/cardapio', label: 'Cardápio', icon: UtensilsCrossed },
  { href: '/admin/cupons', label: 'Cupons', icon: Tag },
  { href: '/admin/entrega', label: 'Entrega', icon: Truck },
  { href: '/admin/horarios', label: 'Horários', icon: Clock },
  { href: '/admin/equipe', label: 'Equipe', icon: Users },
]

export function AdminNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Seções do admin" className="-mx-1 mb-8 mt-3 flex gap-2 overflow-x-auto px-1 pb-2">
      {TABS.map(({ href, label, icon: Icon }) => {
        const on = pathname === href
        return (
          <Link key={href} href={href} aria-current={on ? 'page' : undefined}
            className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold no-underline transition ${on ? 'bg-charcoal text-white' : 'bg-sand-3 text-ink-soft hover:bg-sand-4'}`}>
            <Icon size={16} />{label}
          </Link>
        )
      })}
    </nav>
  )
}
