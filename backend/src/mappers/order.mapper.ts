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

// Cozinha: sem nenhum dado pessoal do cliente.
export const toKitchenView = ({ order: o, lines, history }: Details) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  lines,
  history,
  paidAt: (o.paidAt ?? o.createdAt).toISOString(),
});

// Fila de entregas: só o bairro.
export const toQueueView = ({ order: o, lines, history }: Details) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  lines,
  totalCents: o.totalCents,
  history,
  neighborhood: o.address.neighborhood,
  readyAt: (o.readyAt ?? o.createdAt).toISOString(),
});

// Entrega aceita: o entregador atribuído vê endereço e primeiro nome.
export const toAssignedView = (d: Details) => ({
  ...toQueueView(d),
  address: d.order.address,
  customerName: d.order.customerName,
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
  courierName: o.courierName ?? undefined,
  neighborhood: o.address.neighborhood,
  couponCode: o.couponCode ?? undefined,
  lines,
});
