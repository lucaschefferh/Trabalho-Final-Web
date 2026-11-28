import { Column, Entity, PrimaryColumn } from 'typeorm';
import { int, bool } from './columns.js';

@Entity('store_settings')
export class StoreSettings {
  @PrimaryColumn({ type: 'int' }) id: number; // linha única (id = 1)
  @int() freeShippingMinCents: number;
}

@Entity('opening_hours')
export class OpeningHour {
  @PrimaryColumn({ type: 'int' }) day: number;
  @bool(false) closed: boolean;
  @Column({ type: 'varchar', length: 5 }) open: string;
  @Column({ type: 'varchar', length: 5 }) close: string;
}
