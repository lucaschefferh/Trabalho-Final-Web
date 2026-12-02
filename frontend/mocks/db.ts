import type { Address, Order, PaymentMethod } from '@/lib/types'
import { categories, coupons, feeBands, menuItems, seedUsers, store, zones, type MockUser } from './seed'

// "Banco" do mock: vive no localStorage e é sincronizado entre abas (BroadcastChannel),
// para dá para ter cliente, cozinha e entregador abertos ao mesmo tempo e ver o tempo real funcionar.
interface Db {
  users: MockUser[]
  addresses: Record<string, Address[]> // userId -> endereços
  orders: Order[]
  orderOwner: Record<string, string> // orderId -> userId
  orderCourier: Record<string, string> // orderId -> userId do entregador
  orderPayment: Record<string, PaymentMethod> // orderId -> forma do pagamento aprovado
  nextOrderNumber: number
}

const KEY = 'delivery-mock-db'
const fresh = (): Db => ({
  users: structuredClone(seedUsers),
  addresses: {
    u1: [{ id: 'ad1', cep: '85892-000', neighborhood: 'Centro', street: 'Rua das Flores', number: '100' }],
  },
  orders: [], orderOwner: {}, orderCourier: {}, orderPayment: {}, nextOrderNumber: 1001,
})

const load = (): Db => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = { ...fresh(), ...(JSON.parse(raw) as Db) }
      for (const o of d.orders) { o.reviews ??= []; o.fulfillment ??= 'ENTREGA' } // pedidos gravados antes do RF9 e da retirada
      return d
    }
  } catch { /* ignora */ }
  return fresh()
}
export const db: Db = load()

// Catálogo = o que o admin edita (cardápio, estoque, cupons, faixas, horário). As tabelas do seed são arrays/objetos
// mutáveis compartilhados com pricing.ts; aqui são gravadas e restauradas NO LUGAR para todo o mock enxergar o mesmo estado.
const CATALOG = 'delivery-mock-catalog'
const replace = <T,>(target: T[], src: T[]) => { target.splice(0, target.length, ...src) }
const saveCatalog = () => localStorage.setItem(CATALOG, JSON.stringify({ categories, menuItems, zones, feeBands, coupons, store }))
const restoreCatalog = () => {
  try {
    const raw = localStorage.getItem(CATALOG); if (!raw) return
    const c = JSON.parse(raw)
    replace(categories, c.categories); replace(menuItems, c.menuItems); replace(zones, c.zones); replace(feeBands, c.feeBands); replace(coupons, c.coupons)
    Object.assign(store, c.store)
  } catch { /* catálogo corrompido: segue com o seed */ }
}
restoreCatalog()
export const refresh = () => { Object.assign(db, load()); restoreCatalog() } // relê o que outra aba gravou

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('delivery-mock') : null

// Eventos para OUTRAS abas só saem depois de o estado novo estar gravado: a entrega pelo BroadcastChannel é assíncrona
// e uma aba que recebesse o aviso antes da gravação releria o estado antigo e mostraria a tela desatualizada.
const pending: unknown[] = []
const flush = () => { while (pending.length) channel?.postMessage({ kind: 'evt', detail: pending.shift() }) }

export const save = () => { localStorage.setItem(KEY, JSON.stringify(db)); saveCatalog(); channel?.postMessage({ kind: 'db' }); flush() }
export const resetDb = () => { Object.assign(db, fresh()); save() }

// Sessão (o "cookie" do refresh token) fica por aba: permite logar como papéis diferentes em abas diferentes.
const SESSION = 'delivery-mock-session'
export const getRefreshUser = () => sessionStorage.getItem(SESSION)
export const setRefreshUser = (id: string | null) => (id ? sessionStorage.setItem(SESSION, id) : sessionStorage.removeItem(SESSION))

// Barramento SSE. `target` é o id de um usuário ou um papel (ex.: 'COZINHEIRO'); chega a todas as abas.
export const bus = new EventTarget()
const dispatch = (detail: unknown) => bus.dispatchEvent(new CustomEvent('evt', { detail }))
export const publish = (type: string, data: unknown, target?: string) => {
  const detail = { type, data, target }
  dispatch(detail) // esta aba já tem o estado em memória
  pending.push(detail)
  queueMicrotask(flush) // se o handler não chamar save(), o evento sai logo depois assim mesmo
}
if (channel) channel.onmessage = (e) => {
  refresh() // o estado novo já foi gravado antes da mensagem (gravação síncrona no localStorage)
  if (e.data.kind === 'evt') dispatch(e.data.detail)
}

export const uid = () => Math.random().toString(36).slice(2, 10)
