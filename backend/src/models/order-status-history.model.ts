import {
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { OrderStatus } from '../types/contract.js';
import { ref, refOpt, timestamp, text } from './columns.js';
import { Order } from './order.model.js';

@Entity('order_status_history')
export class OrderStatusHistory {
  @PrimaryGeneratedColumn() id: number;
  @Index()
  @ForeignKey(() => Order, { onDelete: 'CASCADE' })
  @ref()
  orderId: string;
  @Column({ type: 'varchar', length: 30, nullable: true })
  from: OrderStatus | null;
  @Column({ type: 'varchar', length: 30 }) to: OrderStatus;
  @timestamp() at: Date;
  @text() by: string; // rótulo exibível; nunca o nome do cliente
  @refOpt() byUserId: string | null;
}
