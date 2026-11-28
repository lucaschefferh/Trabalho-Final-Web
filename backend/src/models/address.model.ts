import { Entity, ForeignKey, Index } from 'typeorm';
import { id, ref, timestamp, text, textOpt } from './columns.js';
import { User } from './user.model.js';

@Entity('addresses')
export class Address {
  @id() id: string;
  @Index()
  @ForeignKey(() => User, { onDelete: 'CASCADE' })
  @ref()
  userId: string;
  @text() cep: string;
  @text() neighborhood: string;
  @text() street: string;
  @text() number: string;
  @textOpt() complement: string | null;
  @timestamp() createdAt: Date;
}
