import {
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { PaymentMethod, PaymentStatus } from '../types/contract.js';
import { ref, timestamp, timestampOpt, text, int } from './columns.js';
import { Order } from './order.model.js';

@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn() id: number;
  @Index()
  @ForeignKey(() => Order, { onDelete: 'CASCADE' })
  @ref()
  orderId: string;
  @Column({ type: 'varchar', length: 10 }) method: PaymentMethod;
  @Column({ type: 'varchar', length: 20 }) status: PaymentStatus;
  @int() amountCents: number;
  @text() gatewayRef: string;
  @timestampOpt() refundedAt: Date | null;
  @timestamp() createdAt: Date;
}
