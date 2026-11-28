import { Column, Entity, Generated } from 'typeorm';
import { id, text } from './columns.js';

@Entity('categories')
export class Category {
  @id() id: string;
  @text() name: string;
  @Generated('increment') @Column({ type: 'int' }) position: number;
}
