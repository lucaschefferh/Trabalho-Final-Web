import type { PaymentMethod } from '../types/contract.js';
import type { Details } from '../services/order-details.js';

// Cada perfil enxerga um recorte diferente do mesmo pedido.
// Visão do cliente (dono do pedido).
export const toOrderView = ({
  order: o,
  lines,
  history,
  reviews,
}: Details) => ({
  id: o.id,
  number: o.number,
  customerName: o.customerName,
  fulfillment: o.fulfillment,
  status: o.status,
  paymentStatus: o.paymentStatus,
  subtotalCents: o.subtotalCents,
  discountCents: o.discountCents,
  deliveryFeeCents: o.deliveryFeeCents,
  freeShipping: o.freeShipping,
  totalCents: o.totalCents,
  couponCode: o.couponCode ?? undefined,
  address: o.address,
  expiresAt: o.expiresAt?.toISOString(),
  createdAt: o.createdAt.toISOString(),
  courierName: o.courierName ?? undefined,
  lines,
  history,
  reviews,
});

// Cozinha: só o primeiro nome do cliente (`customerName` já é gravado assim). Nunca endereço nem telefone.
export const toKitchenView = ({ order: o, lines, history }: Details) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  customerName: o.customerName,
  fulfillment: o.fulfillment,
  lines,
  history,
  paidAt: (o.paidAt ?? o.createdAt).toISOString(),
});

// Histórico da cozinha: o mesmo cartão, com o momento da última mudança de situação.
export const toKitchenHistoryView = (details: Details) => ({
  ...toKitchenView(details),
  statusChangedAt: details.order.statusChangedAt.toISOString(),
});

// Fila de entregas: tudo sobre o pedido (itens, valores, cupom, pagamento, horários), mas do cliente só o
// bairro. Endereço, nome e telefone ficam para depois do aceite.
export const toQueueView = (
  { order: o, lines, history }: Details,
  paymentMethod?: PaymentMethod,
) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  lines,
  subtotalCents: o.subtotalCents,
  discountCents: o.discountCents,
  deliveryFeeCents: o.deliveryFeeCents,
  freeShipping: o.freeShipping,
  totalCents: o.totalCents,
  couponCode: o.couponCode ?? undefined,
  paymentMethod,
  history,
  neighborhood: o.address.neighborhood,
  paidAt: o.paidAt?.toISOString(),
  readyAt: (o.readyAt ?? o.createdAt).toISOString(),
});

// Entrega aceita: o entregador atribuído vê endereço e primeiro nome. O telefone (que não fica no pedido,
// só no usuário) vai apenas enquanto a entrega está em andamento, para contato em caso de incidente.
export const toAssignedView = (
  d: Details,
  extra: { customerPhone?: string; paymentMethod?: PaymentMethod } = {},
) => ({
  ...toQueueView(d, extra.paymentMethod),
  address: d.order.address,
  customerName: d.order.customerName,
  ...(extra.customerPhone ? { customerPhone: extra.customerPhone } : {}),
});

// Administração: operação, sem e-mail nem telefone (LGPD).
export const toAdminView = ({ order: o, lines }: Details) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  paymentStatus: o.paymentStatus,
  totalCents: o.totalCents,
  createdAt: o.createdAt.toISOString(),
  customerName: o.customerName,
  fulfillment: o.fulfillment,
  courierName: o.courierName ?? undefined,
  neighborhood: o.address.neighborhood,
  couponCode: o.couponCode ?? undefined,
  lines,
});
