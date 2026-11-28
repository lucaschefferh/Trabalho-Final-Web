import type { OrderStatus, Role } from '../types/contract.js';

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
    SAIU_PARA_ENTREGA: ['ENTREGADOR'],
    CANCELADO: ['COZINHEIRO', 'ADMIN'],
  },
  SAIU_PARA_ENTREGA: { ENTREGUE: ['ENTREGADOR'], CANCELADO: ['ADMIN'] },
  ENTREGUE: {},
  CANCELADO: {},
};

export const canTransition = (
  from: OrderStatus,
  to: OrderStatus,
  actor: ActorKind,
) => TRANSITIONS[from][to]?.includes(actor) ?? false;

export const ORDER_TTL_MS = 15 * 60_000; // prazo para pagar

export const isExpired = (
  order: { status: OrderStatus; expiresAt: Date | null },
  now = new Date(),
) =>
  order.status === 'AGUARDANDO_PAGAMENTO' &&
  !!order.expiresAt &&
  order.expiresAt.getTime() < now.getTime();
