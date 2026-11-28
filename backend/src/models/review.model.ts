import {
  Column,
  Entity,
  ForeignKey,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { ReviewTarget } from '../types/contract.js';
import { ref, timestamp, textOpt, int } from './columns.js';
import { Order } from './order.model.js';

@Entity('reviews')
@Unique(['orderId', 'target']) // uma avaliação de cada tipo por pedido (RF9)
export class Review {
  @PrimaryGeneratedColumn() id: number;
  @ForeignKey(() => Order, { onDelete: 'CASCADE' }) @ref() orderId: string;
  @Column({ type: 'varchar', length: 10 }) target: ReviewTarget;
  @int() rating: number;
  @textOpt() comment: string | null;
  @timestamp() createdAt: Date;
}
