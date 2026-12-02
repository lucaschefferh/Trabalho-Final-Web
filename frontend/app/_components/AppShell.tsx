'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ClipboardList, LogOut, Mail, Pencil, Sandwich, Settings, ShoppingBag, Trash2, User, UtensilsCrossed, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { brl } from '@/lib/money'
import { authService, storeService } from '@/lib/services'
import { useEventStream } from '@/lib/useEventStream'
import { ItemDialog } from './ItemDialog'
import { errMsg, Photo, Stepper } from './ui'
import { Sheet, SheetClose, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { useConfirm } from '../_providers/confirm'
import { homeFor, useAuth } from '../_providers/auth'
import { useCart, type CartLine } from '../_providers/cart'

// ---------- Contexto do shell: busca do cardápio e gavetas ----------
interface ShellState { search: string; setSearch: (s: string) => void; openProfile: () => void; openBag: () => void }
const ShellContext = createContext<ShellState | null>(null)
export const useShell = () => {
  const c = useContext(ShellContext)
  if (!c) throw new Error('useShell fora do AppShell')
  return c
}

const STAFF = ['/cozinha', '/entregas', '/admin']
const FOCUSED = ['/checkout'] // sem navegação, faixa nem rodapé: nada tira o cliente do pagamento
// Páginas de formulário ficam em coluna estreita; o resto usa o container do kit (1184 px).
const NARROW: [string, string][] = [['/carrinho', 'max-w-2xl']]
const roleLabel = { CLIENTE: 'Cliente', COZINHEIRO: 'Cozinha', ENTREGADOR: 'Entregas', ADMIN: 'Administração' } as const

// ---------- Marca ----------
function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 text-ink no-underline">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-white"><Sandwich size={22} strokeWidth={1.8} /></span>
      <span className="text-xl font-semibold tracking-[-0.03em] sm:text-2xl">Delivery</span>
    </Link>
  )
}

// ---------- Barra superior ----------
function Header({ focused }: { focused: boolean }) {
  const pathname = usePathname()
  const { user } = useAuth()
  const { count, lines } = useCart()
  const total = lines.reduce((s, l) => s + l.estimatedUnitCents * l.quantity, 0)
  const { openBag, openProfile } = useShell()
  const customer = !user || user.role === 'CLIENTE'
  const link = (href: string, label: string, on: boolean) => (
    <Link href={href} aria-current={on ? 'page' : undefined} className={`text-[15px] no-underline transition ${on ? 'font-semibold text-brand' : 'font-medium text-ink hover:text-brand'}`}>{label}</Link>
  )
  if (focused) return (
    <header className="border-b border-black/5 bg-paper">
      <div className="mx-auto flex h-20 max-w-[1184px] items-center justify-between px-4 sm:px-6">
        <Brand />
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-ink no-underline hover:text-brand"><ArrowLeft size={16} />Voltar ao cardápio</Link>
      </div>
    </header>
  )
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-paper/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-[1184px] items-center gap-3 px-4 sm:px-6 lg:gap-8">
        <Brand href={user ? homeFor[user.role] : '/'} />
        <nav aria-label="Navegação principal" className="hidden gap-8 lg:flex">
          {customer && link('/', 'Cardápio', pathname === '/')}
          {user?.role === 'CLIENTE' && link('/pedidos', 'Meus pedidos', pathname.startsWith('/pedidos'))}
          {user && user.role !== 'CLIENTE' && link(homeFor[user.role], roleLabel[user.role], true)}
        </nav>
        <div className="flex-1" />
        {customer && (
          <button onClick={openBag} aria-label={`Abrir meu pedido, ${count} ${count === 1 ? 'item' : 'itens'}${count ? `, ${brl(total)}` : ''}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-[15px] font-semibold text-white transition hover:bg-brand-dark">
            <ShoppingBag size={18} strokeWidth={2} />
            <span className="max-sm:hidden">{count > 0 ? `Meu pedido · ${brl(total)}` : 'Meu pedido'}</span>
            {count > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-xs font-bold text-brand">{count}</span>}
          </button>
        )}
        {user ? (
          <button className="grid h-11 w-11 place-items-center rounded-full bg-brand text-white transition hover:bg-brand-dark" aria-label="Conta" onClick={openProfile}><User size={20} strokeWidth={2} /></button>
        ) : (
          <Link href="/login" className="btn-soft !h-11 !px-4 sm:!px-5">Entrar</Link>
        )}
      </div>
      {customer && (
        <nav aria-label="Navegação" className="mx-auto flex max-w-[1184px] gap-6 px-6 pb-3 lg:hidden">
          {link('/', 'Cardápio', pathname === '/')}
          {user?.role === 'CLIENTE' && link('/pedidos', 'Meus pedidos', pathname.startsWith('/pedidos'))}
        </nav>
      )}
    </header>
  )
}

// ---------- Faixa de status: tudo sobre entrega num só lugar, antes do checkout ----------
function StatusStrip() {
  const status = useQuery({ queryKey: ['store-status'], queryFn: storeService.status })
  if (!status.data) return <div className="h-9 bg-sand-2" />
  const { open, message, freeShippingMinCents, minDeliveryFeeCents } = status.data
  return (
    <div className="bg-sand-2 text-xs">
      <div className="mx-auto flex min-h-9 max-w-[1184px] flex-wrap items-center justify-between gap-x-6 gap-y-0.5 px-4 py-1.5 sm:px-6">
        <p className="flex items-center gap-2 text-ink-soft">
          <span aria-hidden className={`h-2 w-2 rounded-full ${open ? 'bg-leaf' : 'bg-brand'}`} />
          <b className={`uppercase tracking-wide ${open ? 'text-leaf' : 'text-brand'}`}>{open ? 'Aberto' : 'Fechado'}</b>
          {message && <span>{message}</span>}
          {!open && !message && <span>Você pode ver o cardápio, mas não finalizar pedidos.</span>}
        </p>
        <p className="text-ink-soft">
          Entrega a partir de <b className="text-ink">{brl(minDeliveryFeeCents)}</b> ou <b className="text-ink">retirada sem taxa</b>
          <span aria-hidden className="mx-2 text-muted">·</span>
          <b className="text-leaf">Frete grátis acima de {brl(freeShippingMinCents)}</b>
        </p>
      </div>
    </div>
  )
}

// ---------- Rodapé ----------
function Footer() {
  const { user } = useAuth()
  return (
    <footer className="mt-20 bg-sand">
      <div className="mx-auto grid max-w-[1184px] gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Brand />
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-soft">Peça pelo site, pague com Pix ou cartão e acompanhe o preparo e a entrega do seu pedido em tempo real.</p>
        </div>
        <div>
          <h4 className="mb-3 text-lg">Como funciona</h4>
          <ol className="space-y-1.5 text-sm text-ink-soft"><li>1. Escolha e personalize</li><li>2. Pague com Pix ou cartão</li><li>3. A cozinha prepara</li><li>4. Receba em casa</li></ol>
        </div>
        <div>
          <h4 className="mb-3 text-lg">Sua conta</h4>
          <ul className="space-y-1.5 text-sm">
            {user ? <li><Link href="/pedidos" className="text-ink-soft">Meus pedidos</Link></li> : <><li><Link href="/login" className="text-ink-soft">Entrar</Link></li><li><Link href="/cadastro" className="text-ink-soft">Criar conta</Link></li></>}
          </ul>
        </div>
      </div>
      <div className="border-t border-sand-4"><p className="mx-auto max-w-[1184px] px-6 py-5 text-xs text-muted">Projeto acadêmico de Desenvolvimento Web. Pagamentos simulados; nenhum valor é cobrado.</p></div>
    </footer>
  )
}

// ---------- Gaveta lateral (painel "Your Hearth Order" do kit) ----------
function Drawer({ title, icon, onClose, children, footer }: { title: string; icon: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const returnFocus = useReturnFocus()
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent showCloseButton={false} aria-describedby={undefined} onCloseAutoFocus={returnFocus} className="w-full max-w-[440px] gap-0 border-0 sm:max-w-[440px]">
        <div className="flex h-20 shrink-0 items-center justify-between bg-sand px-6">
          <SheetTitle className="flex items-center gap-3 text-xl font-bold tracking-[-0.02em]"><span className="text-brand">{icon}</span>{title}</SheetTitle>
          <SheetClose className="icon-btn !h-9 !w-9 !bg-white" aria-label="Fechar"><X size={18} /></SheetClose>
        </div>
        <div className="flex-1 overflow-auto p-6">{children}</div>
        {footer && <div className="shrink-0 bg-sand p-6">{footer}</div>}
      </SheetContent>
    </Sheet>
  )
}

function BagDrawer({ onClose }: { onClose: () => void }) {
  const { lines, setQty, remove, count } = useCart()
  const router = useRouter()
  const menu = useQuery({ queryKey: ['menu'], queryFn: storeService.menu })
  const [editing, setEditing] = useState<CartLine | null>(null)
  const editItem = editing && menu.data?.items.find((i) => i.id === editing.itemId)
  const est = lines.reduce((s, l) => s + l.estimatedUnitCents * l.quantity, 0)
  return (
    <Drawer
      title={`Seu pedido${count ? ` (${count})` : ''}`} icon={<ShoppingBag size={22} />} onClose={onClose}
      footer={lines.length > 0 && (
        <>
          <div className="flex items-baseline justify-between"><span className="text-lg font-bold">Subtotal</span><span className="text-2xl font-bold text-brand">{brl(est)}</span></div>
          <p className="mt-1 text-xs text-muted">Entrega e descontos aparecem no checkout, antes de você pagar.</p>
          <button className="btn mt-4 w-full" onClick={() => { onClose(); router.push('/checkout') }}>Confirmar pedido</button>
        </>
      )}
    >
      {lines.length === 0 ? (
        <div className="py-16 text-center"><UtensilsCrossed size={40} strokeWidth={1.2} className="mx-auto mb-4 text-muted" /><p className="font-semibold">Seu pedido está vazio</p><p className="mt-1 text-sm text-muted">Escolha um prato no cardápio.</p></div>
      ) : (
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.key} className="flex gap-3 rounded-2xl bg-sand p-3">
              <Photo src={l.imageUrl} className="h-20 w-20 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2">
                  <b className="text-[15px] leading-tight">{l.name}</b>
                  <button aria-label={`Remover ${l.name}`} onClick={() => remove(l.key)} className="text-muted hover:text-brand"><Trash2 size={16} /></button>
                </div>
                {l.summary.length > 0 && <p className="truncate text-xs text-muted">{l.summary.join(' · ')}</p>}
                {l.note && <p className="truncate text-xs text-muted">Obs.: {l.note}</p>}
                {menu.data?.items.some((i) => i.id === l.itemId) && <button className="btn-link mt-1 inline-flex items-center gap-1 text-xs" onClick={() => setEditing(l)}><Pencil size={12} />Editar</button>}
                <div className="mt-2 flex items-center justify-between">
                  <Stepper value={l.quantity} onChange={(n) => setQty(l.key, n)} />
                  <span className="font-bold text-brand">{brl(l.estimatedUnitCents * l.quantity)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && editItem && <ItemDialog item={editItem} editing={editing} onClose={() => setEditing(null)} />}
    </Drawer>
  )
}

function ProfileDrawer({ onClose }: { onClose: () => void }) {
  const { user, logout } = useAuth()
  const cart = useCart()
  const router = useRouter()
  const [error, setError] = useState<unknown>(null)
  const confirm = useConfirm()
  const go = (href: string) => { onClose(); router.push(href) }
  // A sacola fica no navegador, não na conta: ao sair, ela vai junto, para a próxima pessoa não herdar os itens.
  const leave = async () => { await logout(); cart.clear(); onClose(); router.push('/login') }
  const row = 'flex w-full items-center gap-3 rounded-xl bg-sand p-4 text-left text-[15px] font-semibold text-ink transition hover:bg-sand-3'

  const remove = async () => {
    if (!(await confirm({ title: 'Excluir sua conta?', description: 'Seus dados pessoais serão anonimizados e isso não pode ser desfeito.', confirmLabel: 'Excluir conta' }))) return
    try { await authService.deleteAccount(); await leave() } catch (e) { setError(e) }
  }

  return (
    <Drawer title="Minha conta" icon={<User size={22} />} onClose={onClose}>
      {user ? (
        <div className="space-y-3">
          <div className="mb-5 flex items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-brand text-xl font-bold text-white">{user.name[0]}</span>
            <div className="min-w-0"><p className="truncate text-lg font-bold">{user.name}</p><p className="flex items-center gap-1.5 truncate text-sm text-muted"><Mail size={14} />{user.email}</p></div>
          </div>
          {user.role === 'CLIENTE'
            ? <button className={row} onClick={() => go('/pedidos')}><ClipboardList size={20} className="text-brand" />Meus pedidos</button>
            : <button className={row} onClick={() => go(homeFor[user.role])}><ClipboardList size={20} className="text-brand" />Meu painel</button>}
          {user.role === 'CLIENTE' && <button className={row} onClick={() => go('/configuracoes')}><Settings size={20} className="text-brand" />Configurações</button>}
          {user.role === 'CLIENTE' && <button className={row} onClick={remove}><Trash2 size={20} className="text-brand" />Excluir conta</button>}
          {!!error && <p role="alert" className="alert alert-error">{errMsg(error)}</p>}
          <button className={`${row} !bg-white border border-sand-4`} onClick={leave}><LogOut size={20} className="text-brand" />Sair</button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="mb-4 text-ink-soft">Entre para fazer pedidos e acompanhar a entrega.</p>
          <button className="btn w-full" onClick={() => go('/login')}>Entrar</button>
          <button className="btn-soft w-full" onClick={() => go('/cadastro')}>Criar conta</button>
        </div>
      )}
    </Drawer>
  )
}

// ---------- Shell ----------
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [profile, setProfile] = useState(false)
  const [bag, setBag] = useState(false)
  // SSE: qualquer mudança de status do cliente invalida os pedidos em cache (PRD §7, ≤ 3 s).
  useEventStream(user?.role === 'CLIENTE' ? '/events/me' : null, () => qc.invalidateQueries({ queryKey: ['orders'] }))

  const staff = STAFF.some((p) => pathname.startsWith(p))
  const focused = FOCUSED.includes(pathname)
  const narrow = NARROW.find(([p]) => pathname === p)?.[1]
  const value: ShellState = { search, setSearch, openProfile: () => setProfile(true), openBag: () => setBag(true) }

  return (
    <ShellContext value={value}>
      <div className="flex min-h-dvh flex-col">
        <Header focused={focused} />
        {!staff && !focused && <StatusStrip />}
        <main className={`mx-auto w-full flex-1 px-6 py-10 ${narrow ?? 'max-w-[1184px]'}`}>{children}</main>
        {!staff && !focused && <Footer />}
      </div>
      {bag && <BagDrawer onClose={() => setBag(false)} />}
      {profile && <ProfileDrawer onClose={() => setProfile(false)} />}
    </ShellContext>
  )
}
