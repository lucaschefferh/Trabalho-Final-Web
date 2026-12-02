// CONTRATO DA API (PRD §5, §6, §9). Enquanto o back não existe, os handlers do MSW
// em src/mocks devem devolver exatamente estes formatos. Dinheiro SEMPRE em centavos.

export type Role = 'CLIENTE' | 'COZINHEIRO' | 'ENTREGADOR' | 'ADMIN'

export type OrderStatus =
  | 'AGUARDANDO_PAGAMENTO'
  | 'PAGO'
  | 'EM_PREPARO'
  | 'PRONTO'
  | 'SAIU_PARA_ENTREGA'
  | 'ENTREGUE'
  | 'CANCELADO'

export interface ApiError {
  statusCode: number
  message: string | string[]
  error: string
}

// ---------- Auth ----------
export interface User { id: string; name: string; email: string; phone?: string; role: Role }
export interface LoginResponse { accessToken: string; user: User }
export interface Address {
  id: string
  cep: string
  neighborhood: string
  street: string
  number: string
  complement?: string
}
export type NewAddress = Omit<Address, 'id'>
export interface RegisterInput {
  name: string
  email: string
  phone: string
  password: string
  consent: true
  address: NewAddress
}

// ---------- Cardápio (RF2/RF3) ----------
export interface Category { id: string; name: string }
export interface Choice { id: string; name: string; priceCents: number }
export interface OptionGroup { id: string; name: string; min: number; max: number; choices: Choice[] }
export interface Addon { id: string; name: string; priceCents: number }
export interface MenuItem {
  id: string
  categoryId: string
  name: string
  description: string
  priceCents: number
  imageUrl?: string
  stock: number
  active: boolean
  optionGroups: OptionGroup[]
  addons: Addon[]
  removableIngredients: string[]
}
export interface MenuResponse { categories: Category[]; items: MenuItem[] }
// ENTREGA: o entregador leva ao endereço. RETIRADA: o cliente busca na loja (sem frete e sem entregador).
export type Fulfillment = 'ENTREGA' | 'RETIRADA'
// Onde o cliente retira o pedido: endereço da loja e orientações (o admin edita em /admin/entrega).
export interface PickupInfo { cep: string; neighborhood: string; street: string; number: string; complement?: string; instructions?: string }
export interface StoreStatus {
  open: boolean
  message?: string
  freeShippingMinCents: number
  minDeliveryFeeCents: number // menor taxa das faixas: mostra a taxa antes do checkout
  pickup: PickupInfo
}

// ---------- Pedido (RF3/RF4/RF5/RF8) ----------
export interface OrderLineInput {
  itemId: string
  quantity: number
  choiceIds: string[]
  addonIds: string[]
  removedIngredients: string[]
  note?: string
}
export interface QuoteInput { lines: OrderLineInput[]; fulfillment?: Fulfillment; addressId?: string; couponCode?: string } // retirada não leva endereço
export interface Quote {
  fulfillment: Fulfillment
  subtotalCents: number
  discountCents: number
  deliveryFeeCents: number
  freeShipping: boolean
  totalCents: number
  couponCode?: string
}
export interface Neighborhood { name: string; cepPrefix?: string }

export interface OrderLine {
  itemId: string // snapshot: permite "pedir de novo"
  choiceIds: string[]
  addonIds: string[]
  itemName: string
  imageUrl?: string // snapshot da imagem do item no momento da compra
  quantity: number
  unitPriceCents: number
  choices: string[]
  addons: string[]
  removedIngredients: string[]
  note?: string
}
export interface StatusChange { from: OrderStatus | null; to: OrderStatus; at: string; by: string }
export type PaymentStatus = 'PENDENTE' | 'APROVADO' | 'RECUSADO' | 'ESTORNADO'
export interface Order extends Quote {
  id: string
  customerName: string // só o primeiro nome (LGPD)
  number: number
  status: OrderStatus
  lines: OrderLine[]
  address: Address // cópia no momento da compra
  paymentStatus: PaymentStatus
  expiresAt?: string // só em AGUARDANDO_PAGAMENTO (15 min)
  createdAt: string
  history: StatusChange[]
  courierName?: string
  reviews: ReviewView[] // RF9: no máximo uma de cada alvo
}
// ---------- Avaliações (RF9) ----------
export type ReviewTarget = 'ORDER' | 'COURIER'
export interface ReviewInput { target: ReviewTarget; rating: number; comment?: string } // rating: inteiro de 1 a 5
export interface ReviewView extends ReviewInput { createdAt: string }

export type PaymentMethod = 'PIX' | 'CARTAO'
export interface PayInput { method: PaymentMethod; cardLast4?: string }

// ---------- Tempo real (SSE) ----------
export interface OrderStatusEvent { orderId: string; status: OrderStatus }

// ---------- Cozinha (RF6) e entregas (RF7): visões enxutas, sem dados pessoais do cliente ----------
// A cozinha vê só o primeiro nome do cliente (`customerName`), nunca endereço nem telefone.
export type KitchenOrder = Pick<Order, 'id' | 'number' | 'status' | 'customerName' | 'fulfillment' | 'lines' | 'history'> & { paidAt: string }
export type KitchenHistoryOrder = KitchenOrder & { statusChangedAt: string }

export type DeliveryOrder = Pick<Order, 'id' | 'number' | 'status' | 'lines' | 'history' | 'subtotalCents' | 'discountCents' | 'deliveryFeeCents' | 'freeShipping' | 'totalCents' | 'couponCode'> & {
  // Tudo sobre o pedido, mas do cliente só o bairro; o resto vem depois de aceitar.
  neighborhood: string
  paymentMethod?: PaymentMethod
  paidAt?: string
  readyAt: string
  // Só depois de aceitar a entrega o entregador vê o endereço completo e o nome:
  address?: Address
  customerName?: string
  customerPhone?: string // só enquanto a entrega está em andamento, para contato em caso de incidente
}

// ---------- Administração (PRD §4, RF2, RF4, RF8, RF10) ----------
export interface OpeningHour { day: number; closed: boolean; open: string; close: string } // day: 0=domingo … 6=sábado; "HH:MM"; close <= open = vira a meia-noite
export interface FeeBand { upToKm: number; feeCents: number }
export interface DeliveryZone { id: string; name: string; km: number; cepPrefix?: string }
export interface DeliverySettings { freeShippingMinCents: number; bands: FeeBand[]; zones: DeliveryZone[]; pickup: PickupInfo }

export interface Coupon {
  id: string
  code: string
  kind: 'PERCENT' | 'FIXED'
  value: number // % (1–100) ou centavos
  capCents?: number // teto do percentual
  minOrderCents: number
  freeShipping: boolean
  startsAt: string // AAAA-MM-DD
  expiresAt: string
  maxUses: number
  maxUsesPerCustomer: number
  used: number
  active: boolean
}
export type CouponInput = Omit<Coupon, 'id' | 'used'>

export interface AdminMenu { categories: Category[]; items: MenuItem[] } // inclui itens inativos
export type MenuItemInput = Omit<MenuItem, 'id'>

export type StaffRole = Exclude<Role, 'CLIENTE'>
export interface StaffUser { id: string; name: string; email: string; role: StaffRole; active: boolean }
export interface NewStaff { name: string; email: string; password: string; role: StaffRole }

// Visão do admin sobre um pedido: operação, sem e-mail nem telefone do cliente (LGPD).
export interface AdminOrder {
  id: string; number: number; status: OrderStatus; paymentStatus: PaymentStatus; totalCents: number; createdAt: string
  customerName: string; fulfillment: Fulfillment; courierName?: string; neighborhood: string; couponCode?: string; lines: OrderLine[]
}

export interface Report {
  from: string; to: string
  ordersCount: number // pedidos que chegaram a ser pagos
  revenueCents: number // só pagamentos aprovados (cancelado/estornado não conta)
  avgTicketCents: number
  byStatus: Partial<Record<OrderStatus, number>>
  topItems: { name: string; quantity: number }[]
  coupons: { code: string; uses: number; discountCents: number }[]
  ratings: { orderAvg: number | null; orderCount: number; couriers: { name: string; avg: number; count: number }[] } // RF9
}
