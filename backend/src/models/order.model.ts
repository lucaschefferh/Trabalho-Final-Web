import { Column, Entity, ForeignKey, Generated, Index, Unique } from 'typeorm';
import type {
  AddressView,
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
  @Column({ type: 'jsonb' }) address: AddressView; // cópia no momento da compra
  @timestampOpt() expiresAt: Date | null;
  @timestampOpt() paidAt: Date | null;
  @timestampOpt() readyAt: Date | null;
  @timestamp() statusChangedAt: Date;
  @timestamp() createdAt: Date;
}
