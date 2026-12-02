import { Column, Entity, PrimaryColumn } from 'typeorm';
import { int, bool, text, textOpt } from './columns.js';

@Entity('store_settings')
export class StoreSettings {
  @PrimaryColumn({ type: 'int' }) id: number; // linha única (id = 1)
  @int() freeShippingMinCents: number;
  // Endereço de retirada na loja (editável em /admin/entrega).
  @text() pickupCep: string;
  @text() pickupNeighborhood: string;
  @text() pickupStreet: string;
  @text() pickupNumber: string;
  @textOpt() pickupComplement: string | null;
  @textOpt() pickupInstructions: string | null;
}

@Entity('opening_hours')
export class OpeningHour {
  @PrimaryColumn({ type: 'int' }) day: number;
  @bool(false) closed: boolean;
  @Column({ type: 'varchar', length: 5 }) open: string;
  @Column({ type: 'varchar', length: 5 }) close: string;
}
