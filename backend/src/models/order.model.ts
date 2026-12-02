import { Column, Entity, ForeignKey, Generated, Index, Unique } from 'typeorm';
import type {
  AddressView,
  Fulfillment,
  OrderStatus,
  PaymentStatus,
} from '../types/contract.js';
import {
  id,
  ref,
  refOpt,
  timestamp,
  timestampOpt,
  text,
  textOpt,
  int,
  bool,
} from './columns.js';
import { User } from './user.model.js';

@Entity('orders')
@Unique(['number'])
export class Order {
  @id() id: string;
  @Generated('increment') @Column({ type: 'int' }) number: number;
  @Index() @ForeignKey(() => User) @ref() customerId: string;
  @text() customerName: string; // só o primeiro nome (LGPD)
  @Index() @ForeignKey(() => User) @refOpt() courierId: string | null;
  @textOpt() courierName: string | null;
  @Index() @Column({ type: 'varchar', length: 30 }) status: OrderStatus;
  @Column({ type: 'varchar', length: 20 }) paymentStatus: PaymentStatus;
  @int() subtotalCents: number;
  @int() discountCents: number;
  @int() deliveryFeeCents: number;
  @bool(false) freeShipping: boolean;
  @int() totalCents: number;
  @textOpt() couponCode: string | null;
  @Column({ type: 'varchar', length: 10, default: 'ENTREGA' })
  fulfillment: Fulfillment;
  // Cópia no momento da compra: o endereço do cliente (ENTREGA) ou o da loja (RETIRADA).
  @Column({ type: 'jsonb' }) address: AddressView;
  @timestampOpt() expiresAt: Date | null;
  @timestampOpt() paidAt: Date | null;
  @timestampOpt() readyAt: Date | null;
  @timestamp() statusChangedAt: Date;
  @timestamp() createdAt: Date;
}
