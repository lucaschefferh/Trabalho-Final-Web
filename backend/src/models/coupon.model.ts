import {
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { id, ref, timestamp, text, int, bool } from './columns.js';
import { Order } from './order.model.js';
import { User } from './user.model.js';

@Entity('coupons')
@Unique(['code'])
export class Coupon {
  @id() id: string;
  @text() code: string;
  @Column({ type: 'varchar', length: 10 }) kind: 'PERCENT' | 'FIXED';
  @int() value: number;
  @Column({ type: 'int', nullable: true }) capCents: number | null;
  @int() minOrderCents: number;
  @bool(false) freeShipping: boolean;
  @Column({ type: 'date' }) startsAt: string;
  @Column({ type: 'date' }) expiresAt: string;
  @int() maxUses: number;
  @int() maxUsesPerCustomer: number;
  @Column({ type: 'int', default: 0 }) used: number;
  @bool(true) active: boolean;
  @timestamp() createdAt: Date;
}

@Entity('coupon_usages')
@Unique(['orderId'])
@Index(['couponId', 'userId'])
export class CouponUsage {
  @PrimaryGeneratedColumn() id: number;
  @ForeignKey(() => Coupon, { onDelete: 'CASCADE' }) @ref() couponId: string;
  @ForeignKey(() => User) @ref() userId: string;
  @ForeignKey(() => Order, { onDelete: 'CASCADE' }) @ref() orderId: string;
  @timestamp() createdAt: Date;
}
