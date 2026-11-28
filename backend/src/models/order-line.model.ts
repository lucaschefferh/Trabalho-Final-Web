import {
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ref, text, textOpt, int } from './columns.js';
import { Order } from './order.model.js';

@Entity('order_lines')
export class OrderLine {
  @PrimaryGeneratedColumn() id: number;
  @Index()
  @ForeignKey(() => Order, { onDelete: 'CASCADE' })
  @ref()
  orderId: string;
  @ref() itemId: string; // sem FK: é snapshot
  @text() itemName: string;
  @textOpt() imageUrl: string | null;
  @int() quantity: number;
  @int() unitPriceCents: number;
  @Column({ type: 'jsonb' }) choiceIds: string[];
  @Column({ type: 'jsonb' }) addonIds: string[];
  @Column({ type: 'jsonb' }) choices: string[];
  @Column({ type: 'jsonb' }) addons: string[];
  @Column({ type: 'jsonb' }) removedIngredients: string[];
  @textOpt() note: string | null;
}
