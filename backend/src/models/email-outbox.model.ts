import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { timestamp, timestampOpt, text, textOpt } from './columns.js';

export type EmailState = 'PENDENTE' | 'ENVIADO' | 'FALHOU' | 'SIMULADO';
@Entity('email_outbox')
@Index(['state', 'nextAttemptAt'])
export class EmailOutbox {
  @PrimaryGeneratedColumn() id: number;
  @text() recipient: string;
  @text() subject: string;
  @text() body: string; // versão em texto
  @textOpt() html: string | null;
  @Column({ type: 'varchar', length: 10, default: 'PENDENTE' })
  state: EmailState;
  @Column({ type: 'int', default: 0 }) attempts: number;
  @timestamp() nextAttemptAt: Date;
  @timestampOpt() sentAt: Date | null;
  @textOpt() lastError: string | null;
  @timestamp() createdAt: Date;
}
