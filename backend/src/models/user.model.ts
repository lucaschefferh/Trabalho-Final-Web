import { Column, Entity, Unique } from 'typeorm';
import type { Role } from '../types/contract.js';
import { id, timestamp, timestampOpt, text, bool } from './columns.js';

@Entity('users')
@Unique(['email'])
export class User {
  @id() id: string;
  @text() name: string;
  @text() email: string;
  @text() phone: string;
  @text() passwordHash: string;
  @Column({ type: 'varchar', length: 20 }) role: Role;
  @bool(false) emailVerified: boolean;
  @bool(true) active: boolean;
  @timestampOpt() deletedAt: Date | null;
  @timestamp() createdAt: Date;
}
