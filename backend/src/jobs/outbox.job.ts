import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { DataSource, LessThanOrEqual } from 'typeorm';
import { EmailOutbox } from '../models/index.js';
import {
  createTransport,
  isBlockedRecipient,
} from '../services/mail.transport.js';

export const MAX_ATTEMPTS = 5;

@Injectable()
export class OutboxJob {
  private readonly logger = new Logger(OutboxJob.name);
  private transporter?: ReturnType<typeof createTransport>;
  private running = false;

  constructor(
    private readonly db: DataSource,
    private readonly config: ConfigService,
  ) {}

  @Interval(5_000)
  async process() {
    if (this.running) return;
    this.running = true;
    try {
      const repo = this.db.getRepository(EmailOutbox);
      const pending = await repo.find({
        where: {
          state: 'PENDENTE',
          nextAttemptAt: LessThanOrEqual(new Date()),
        },
        order: { id: 'ASC' },
        take: 20,
      });
      for (const mail of pending) await this.deliver(mail);
    } catch (error) {
      this.logger.error(
        `Falha ao processar o outbox: ${(error as Error).message}`,
      );
    } finally {
      this.running = false;
    }
  }

  private async deliver(mail: EmailOutbox) {
    const repo = this.db.getRepository(EmailOutbox);
    // Sem SMTP, ou para as contas de demonstração, o e-mail só fica registrado no banco (ver `pnpm outbox`).
    const smtp = this.smtp();
    if (
      !smtp ||
      isBlockedRecipient(mail.recipient, this.config.get('SMTP_HOST'))
    ) {
      await repo.update(mail.id, { state: 'SIMULADO' });
      return;
    }
    try {
      await smtp.sendMail({
        from: this.config.get('MAIL_FROM'),
        to: mail.recipient,
        subject: mail.subject,
        text: mail.body,
        html: mail.html ?? undefined,
      });
      await repo.update(mail.id, {
        state: 'ENVIADO',
        sentAt: new Date(),
        attempts: mail.attempts + 1,
      });
    } catch (error) {
      const attempts = mail.attempts + 1;
      await repo.update(mail.id, {
        attempts,
        state: attempts >= MAX_ATTEMPTS ? 'FALHOU' : 'PENDENTE',
        nextAttemptAt: new Date(Date.now() + 2 ** attempts * 60_000), // 2, 4, 8, 16 min
        lastError: (error as { code?: string }).code ?? 'ERRO_SMTP',
      });
      // Sem destinatário nem mensagem do servidor: e-mail não aparece em log (LGPD).
      this.logger.warn(
        `E-mail ${mail.id} não enviado (tentativa ${attempts} de ${MAX_ATTEMPTS}).`,
      );
    }
  }

  private smtp() {
    return (this.transporter ??= createTransport((key) =>
      this.config.get<string>(key),
    ));
  }
}
