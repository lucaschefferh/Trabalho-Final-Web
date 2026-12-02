import type { Fulfillment, OrderStatus, Role } from '../types/contract.js';

export type ActorKind = Role | 'SISTEMA';

// Ciclo de vida do pedido (PRD §6). Qualquer transição fora desta tabela é rejeitada.
const TRANSITIONS: Record<
  OrderStatus,
  Partial<Record<OrderStatus, ActorKind[]>>
> = {
  AGUARDANDO_PAGAMENTO: {
    PAGO: ['SISTEMA'], // retorno do gateway
    CANCELADO: ['CLIENTE', 'ADMIN', 'SISTEMA'],
  },
  PAGO: {
    EM_PREPARO: ['COZINHEIRO'],
    CANCELADO: ['CLIENTE', 'COZINHEIRO', 'ADMIN'],
  },
  EM_PREPARO: { PRONTO: ['COZINHEIRO'], CANCELADO: ['COZINHEIRO', 'ADMIN'] },
  PRONTO: {
    SAIU_PARA_ENTREGA: ['ENTREGADOR'], // só ENTREGA
    ENTREGUE: ['COZINHEIRO'], // só RETIRADA: a cozinha entrega ao cliente no balcão
    CANCELADO: ['COZINHEIRO', 'ADMIN'],
  },
  SAIU_PARA_ENTREGA: { ENTREGUE: ['ENTREGADOR'], CANCELADO: ['ADMIN'] },
  ENTREGUE: {},
  CANCELADO: {},
};

// Na retirada não existe entregador: o pedido pronto vai direto para "entregue" (retirado), pela cozinha.
// Na entrega, o pedido pronto só sai com o entregador.
const FULFILLMENT_ONLY: Partial<Record<string, Fulfillment>> = {
  'PRONTO>SAIU_PARA_ENTREGA': 'ENTREGA',
  'PRONTO>ENTREGUE': 'RETIRADA',
};

export const canTransition = (
  from: OrderStatus,
  to: OrderStatus,
  actor: ActorKind,
  fulfillment: Fulfillment = 'ENTREGA',
) => {
  const only = FULFILLMENT_ONLY[`${from}>${to}`];
  if (only && only !== fulfillment) return false;
  return TRANSITIONS[from][to]?.includes(actor) ?? false;
};

export const ORDER_TTL_MS = 15 * 60_000; // prazo para pagar

export const isExpired = (
  order: { status: OrderStatus; expiresAt: Date | null },
  now = new Date(),
) =>
  order.status === 'AGUARDANDO_PAGAMENTO' &&
  !!order.expiresAt &&
  order.expiresAt.getTime() < now.getTime();
