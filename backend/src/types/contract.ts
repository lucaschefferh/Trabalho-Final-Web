// Espelho do contrato em frontend/lib/types.ts. Mudou lá, muda aqui. Dinheiro SEMPRE em centavos.

export const ROLES = ['CLIENTE', 'COZINHEIRO', 'ENTREGADOR', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES = ['COZINHEIRO', 'ENTREGADOR', 'ADMIN'] as const;

export const ORDER_STATUSES = [
  'AGUARDANDO_PAGAMENTO',
  'PAGO',
  'EM_PREPARO',
  'PRONTO',
  'SAIU_PARA_ENTREGA',
  'ENTREGUE',
  'CANCELADO',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = 'PENDENTE' | 'APROVADO' | 'RECUSADO' | 'ESTORNADO';
export type PaymentMethod = 'PIX' | 'CARTAO';
export type ReviewTarget = 'ORDER' | 'COURIER';
// ENTREGA: o entregador leva ao endereço. RETIRADA: o cliente busca na loja (sem frete e sem entregador).
export const FULFILLMENTS = ['ENTREGA', 'RETIRADA'] as const;
export type Fulfillment = (typeof FULFILLMENTS)[number];

export interface Choice {
  id: string;
  name: string;
  priceCents: number;
}
export interface OptionGroup {
  id: string;
  name: string;
  min: number;
  max: number;
  choices: Choice[];
}
export type Addon = Choice;

export interface MenuItemView {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  imageUrl?: string;
  stock: number;
  active: boolean;
  optionGroups: OptionGroup[];
  addons: Addon[];
  removableIngredients: string[];
}

export interface OrderLineInput {
  itemId: string;
  quantity: number;
  choiceIds: string[];
  addonIds: string[];
  removedIngredients: string[];
  note?: string;
}

export interface Quote {
  fulfillment: Fulfillment;
  subtotalCents: number;
  discountCents: number;
  deliveryFeeCents: number;
  freeShipping: boolean;
  totalCents: number;
  couponCode?: string;
}

export interface AddressView {
  id: string;
  cep: string;
  neighborhood: string;
  street: string;
  number: string;
  complement?: string;
}

// Onde o cliente retira o pedido: endereço da loja e orientações (editáveis pelo admin).
export interface PickupInfo {
  cep: string;
  neighborhood: string;
  street: string;
  number: string;
  complement?: string;
  instructions?: string;
}

export interface OpeningHourView {
  day: number; // 0=domingo … 6=sábado
  closed: boolean;
  open: string; // "HH:MM"; close <= open = vira a meia-noite
  close: string;
}
