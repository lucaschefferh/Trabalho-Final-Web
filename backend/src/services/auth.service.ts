import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import {
  DataSource,
  type EntityManager,
  IsNull,
  MoreThan,
  type EntityTarget,
} from 'typeorm';
import { durationMs, newId, newToken, sha256 } from '../utils/helpers.js';
import {
  Address,
  EmailVerificationToken,
  PasswordResetToken,
  RefreshToken,
  User,
} from '../models/index.js';
import { NotificationsService } from './notifications.service.js';
import { toUserView, type UserView } from '../mappers/user.mapper.js';
import type { LoginDto, RegisterDto } from '../dtos/auth.dto.js';

export const BCRYPT_ROUNDS = 10;
const CONFIRM_TTL = durationMs('15m');
export const MAX_CODE_ATTEMPTS = 5;
const RESET_TTL = durationMs('30m');
const RESEND_INTERVAL = 60_000; // 1 reenvio por minuto
// O refresh token vale uma vez, mas o navegador pode abandonar a página (recarga rápida) depois de o servidor
// já ter girado o token, e o cookie novo nunca chega. Por isso o token recém-usado ainda é aceito por esta janela
// curta; passada ela, volta a valer uma única vez.
export const REFRESH_GRACE_MS = 10_000;

// Revoga de verdade: expira os refresh tokens do usuário, inclusive os usados há poucos segundos, que a
// janela de tolerância ainda aceitaria. Usado em troca/redefinição de senha e desativação de conta.
export const revokeSessions = (m: EntityManager, userId: string) => {
  const now = new Date();
  return m.update(
    RefreshToken,
    { userId, expiresAt: MoreThan(now) },
    { usedAt: now, expiresAt: now },
  );
};

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

type Token = PasswordResetToken | RefreshToken;

const newCode = () => String(randomInt(1_000_000)).padStart(6, '0');
// O usuário entra no hash: o mesmo código em contas diferentes gera hashes diferentes.
export const codeHash = (userId: string, code: string) =>
  sha256(`${userId}:${code}`);

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: UserView;
}

@Injectable()
export class AuthService {
  // Comparado quando o e-mail não existe, para o tempo de resposta não revelar o cadastro.
  private readonly dummyHash = bcrypt.hashSync(
    'senha-inexistente',
    BCRYPT_ROUNDS,
  );

  constructor(
    private readonly db: DataSource,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  get refreshTtlMs() {
    return durationMs(this.config.get('JWT_REFRESH_TTL') ?? '7d');
  }

  async register(dto: RegisterDto) {
    const email = normalizeEmail(dto.email);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const code = await this.db.transaction(async (m) => {
      if (await m.existsBy(User, { email }))
        throw new ConflictException('E-mail já cadastrado.');
      const user = await m.save(
        m.create(User, {
          id: newId(),
          name: dto.name.trim(),
          email,
          phone: dto.phone,
          passwordHash,
          role: 'CLIENTE', // autocadastro é sempre de cliente
          emailVerified: false,
          active: true,
          createdAt: new Date(),
        }),
      );
      await m.insert(Address, {
        ...dto.address,
        id: newId(),
        userId: user.id,
        createdAt: new Date(),
      });
      return this.sendConfirmation(m, user);
    });
    return {
      message: 'Enviamos um e-mail de confirmação.',
      // Só para testes locais (Postman e e2e). Com e-mail real, fica desligado.
      ...(this.config.get('DEMO_EXPOSE_CONFIRM_CODE') === 'true' && {
        confirmCode: code,
      }),
    };
  }

  async confirmEmail(email: string, code: string) {
    const confirmed = await this.db.transaction(async (m) => {
      const user = await this.findByEmail(m, email);
      if (!user || user.emailVerified) return false;
      // Conta a tentativa em um único UPDATE (com trava na linha) antes de comparar o código.
      const result = await m
        .createQueryBuilder()
        .update(EmailVerificationToken)
        .set({ attempts: () => 'attempts + 1' })
        .where(
          '"userId" = :userId AND "usedAt" IS NULL AND "expiresAt" > :now AND attempts < :max',
          {
            userId: user.id,
            now: new Date(),
            max: MAX_CODE_ATTEMPTS,
          },
        )
        .returning('"tokenHash"')
        .execute();
      const stored = (result.raw as { tokenHash: string }[])[0]?.tokenHash;
      if (stored !== codeHash(user.id, code)) return false;
      await m.update(
        EmailVerificationToken,
        { userId: user.id },
        { usedAt: new Date() },
      );
      await m.update(User, { id: user.id }, { emailVerified: true });
      return true;
    });
    // O erro sai depois do commit: a tentativa errada precisa ficar registrada.
    if (!confirmed)
      throw new BadRequestException('Código inválido ou expirado.');
    return { message: 'E-mail confirmado.' };
  }

  // Resposta idêntica exista ou não o e-mail.
  async resendConfirmation(email: string) {
    await this.db.transaction(async (m) => {
      const user = await this.findByEmail(m, email);
      if (!user || user.emailVerified) return;
      const last = await m.findOne(EmailVerificationToken, {
        where: { userId: user.id },
        order: { createdAt: 'DESC' },
      });
      if (last && Date.now() - last.createdAt.getTime() < RESEND_INTERVAL)
        return;
      await this.sendConfirmation(m, user);
    });
    return { message: 'Se o e-mail existir, enviamos um novo código.' };
  }

  async login(dto: LoginDto): Promise<Session> {
    const user = await this.findByEmail(this.db.manager, dto.email);
    const matches = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? this.dummyHash,
    );
    if (!user || !matches)
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    if (!user.emailVerified)
      throw new ForbiddenException('EMAIL_NAO_CONFIRMADO');
    if (!user.active)
      throw new ForbiddenException(
        'Conta desativada. Fale com a administração.',
      );
    return this.openSession(this.db.manager, user);
  }

  // Rotação: cada refresh token vale uma única vez.
  async refresh(token: string | undefined): Promise<Session> {
    const session = await this.db.transaction(async (m) => {
      const userId = token
        ? await this.consume(m, RefreshToken, token, REFRESH_GRACE_MS)
        : null;
      const user = userId ? await m.findOneBy(User, { id: userId }) : null;
      if (!user || !user.active || user.deletedAt || !user.emailVerified)
        return null;
      return this.openSession(m, user);
    });
    if (!session) throw new UnauthorizedException('Sessão expirada.');
    return session;
  }

  async logout(token: string | undefined) {
    if (!token) return;
    const now = new Date();
    await this.db.manager.update(
      RefreshToken,
      { tokenHash: sha256(token), expiresAt: MoreThan(now) },
      { usedAt: now, expiresAt: now },
    );
  }

  async forgotPassword(email: string) {
    await this.db.transaction(async (m) => {
      const user = await this.findByEmail(m, email);
      if (!user || !user.active) return;
      const token = await this.issue(m, PasswordResetToken, user.id, RESET_TTL);
      await this.notifications.passwordReset(m, user, token);
    });
    return { message: 'Se o e-mail existir, enviamos um link de recuperação.' };
  }

  async resetPassword(token: string, password: string) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await this.db.transaction(async (m) => {
      const userId = await this.consume(m, PasswordResetToken, token);
      if (!userId) throw new BadRequestException('Link inválido ou expirado.');
      await m.update(User, { id: userId }, { passwordHash });
      // Redefinir a senha derruba todas as sessões (PRD RF1).
      await revokeSessions(m, userId);
    });
    return { message: 'Senha redefinida.' };
  }

  private findByEmail(m: EntityManager, email: string) {
    return m.findOneBy(User, {
      email: normalizeEmail(email),
      deletedAt: IsNull(),
    });
  }

  private async openSession(m: EntityManager, user: User): Promise<Session> {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
    });
    const refreshToken = await this.issue(
      m,
      RefreshToken,
      user.id,
      this.refreshTtlMs,
    );
    return { accessToken, refreshToken, user: toUserView(user) };
  }

  // Um código novo substitui o anterior.
  private async sendConfirmation(m: EntityManager, user: User) {
    const code = newCode();
    await m.delete(EmailVerificationToken, { userId: user.id });
    await m.insert(EmailVerificationToken, {
      id: newId(),
      userId: user.id,
      tokenHash: codeHash(user.id, code),
      expiresAt: new Date(Date.now() + CONFIRM_TTL),
      usedAt: null,
      attempts: 0,
      createdAt: new Date(),
    });
    await this.notifications.emailConfirmation(m, user, code);
    return code;
  }

  // Cria um token novo; o de recuperação anterior deixa de valer.
  private async issue(
    m: EntityManager,
    entity: EntityTarget<Token>,
    userId: string,
    ttl: number,
  ) {
    if (entity !== RefreshToken)
      await m.update(
        entity,
        { userId, usedAt: IsNull() },
        { usedAt: new Date() },
      );
    const token = newToken();
    await m.insert(entity, {
      id: newId(),
      userId,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + ttl),
      usedAt: null,
      createdAt: new Date(),
    });
    return token;
  }

  // Marca como usado em um único UPDATE: duas requisições com o mesmo token, só uma vence.
  private async consume(
    m: EntityManager,
    entity: EntityTarget<Token>,
    token: string,
    graceMs = 0,
  ): Promise<string | null> {
    const now = new Date();
    const result = await m
      .createQueryBuilder()
      .update(entity)
      // COALESCE: o instante do primeiro uso não desliza, senão a janela se renovaria a cada repetição.
      .set({ usedAt: () => 'COALESCE("usedAt", :now)' })
      .where(
        '"tokenHash" = :hash AND "expiresAt" > :now AND ("usedAt" IS NULL OR "usedAt" > :graceFrom)',
        {
          hash: sha256(token),
          now,
          graceFrom: new Date(now.getTime() - graceMs),
        },
      )
      .returning('"userId"')
      .execute();
    return (result.raw as { userId: string }[])[0]?.userId ?? null;
  }
}
