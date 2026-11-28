import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { id, text, textOpt, int } from './columns.js';

@Entity('delivery_zones')
export class DeliveryZone {
  @id() id: string;
  @text() name: string;
  @Column({ type: 'double precision' }) km: number;
  @textOpt() cepPrefix: string | null;
  @int() position: number;
}

@Entity('delivery_fee_bands')
export class DeliveryFeeBand {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'double precision' }) upToKm: number;
  @int() feeCents: number;
}
