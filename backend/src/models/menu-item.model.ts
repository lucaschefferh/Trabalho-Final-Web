import { Column, Entity, ForeignKey, Generated, Index } from 'typeorm';
import type { Addon, OptionGroup } from '../types/contract.js';
import { id, ref, text, textOpt, int, bool } from './columns.js';
import { Category } from './category.model.js';

@Entity('menu_items')
export class MenuItem {
  @id() id: string;
  @Index() @ForeignKey(() => Category) @ref() categoryId: string;
  @text() name: string;
  @text() description: string;
  @int() priceCents: number;
  @textOpt() imageUrl: string | null;
  @int() stock: number;
  @bool(true) active: boolean;
  // Opções e adicionais não têm estoque nem vida própria: são lidos e gravados junto do item.
  @Column({ type: 'jsonb' }) optionGroups: OptionGroup[];
  @Column({ type: 'jsonb' }) addons: Addon[];
  @Column({ type: 'jsonb' }) removableIngredients: string[];
  @Generated('increment') @Column({ type: 'int' }) position: number;
}
