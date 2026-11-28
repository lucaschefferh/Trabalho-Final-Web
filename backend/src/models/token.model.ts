import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { id, ref, timestamp, timestampOpt, text } from './columns.js';
import { User } from './user.model.js';

// Base comum dos três tipos de token de uso único.
abstract class TokenBase {
  @id() id: string;
  @Index()
  @ForeignKey(() => User, { onDelete: 'CASCADE' })
  @ref()
  userId: string;
  @Index({ unique: true }) @text() tokenHash: string;
  @timestamp() expiresAt: Date;
  @timestampOpt() usedAt: Date | null; // usado, revogado ou substituído
  @timestamp() createdAt: Date;
}

@Entity('refresh_tokens')
export class RefreshToken extends TokenBase {}

@Entity('email_verification_tokens')
export class EmailVerificationToken extends TokenBase {
  // Código de 6 dígitos: sem limite de tentativas ele seria adivinhável.
  @Column({ type: 'int', default: 0 }) attempts: number;
}

@Entity('password_reset_tokens')
export class PasswordResetToken extends TokenBase {}
