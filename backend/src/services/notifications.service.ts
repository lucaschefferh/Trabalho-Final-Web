import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EntityManager } from 'typeorm';
import {
  EmailOutbox,
  type Order,
  OrderLine,
  StoreSettings,
  User,
} from '../models/index.js';
import { type EmailContent, renderEmail } from '../templates/email/layout.js';
import * as messages from '../templates/email/messages.js';
import type { OrderStatus } from '../types/contract.js';

// Mudanças de status que geram e-mail (PRD §7).
const ORDER_MAIL: Partial<
  Record<OrderStatus, (mail: messages.OrderMail, order: Order) => EmailContent>
> = {
  PAGO: messages.orderPaid,
  SAIU_PARA_ENTREGA: messages.orderOnTheWay,
  ENTREGUE: messages.orderDelivered,
  CANCELADO: (mail, order) =>
    messages.orderCancelled(mail, order.paymentStatus === 'ESTORNADO'),
};

// Só grava no outbox, SEMPRE na transação de quem chama; o envio é assíncrono (OutboxJob).
@Injectable()
export class NotificationsService {
  constructor(private readonly config: ConfigService) {}

  private link(path: string) {
    return `${this.config.get('APP_URL') ?? 'http://localhost:5173'}${path}`;
  }

  emailConfirmation(m: EntityManager, user: User, code: string) {
    return this.enqueue(
      m,
      user.email,
      messages.confirmEmail(user.name, code, this.link('/confirmar-email')),
    );
  }

  passwordReset(m: EntityManager, user: User, token: string) {
    return this.enqueue(
      m,
      user.email,
      messages.passwordReset(this.link(`/redefinir-senha?token=${token}`)),
    );
  }

  passwordChanged(m: EntityManager, user: User) {
    return this.enqueue(
      m,
      user.email,
      messages.passwordChanged(user.name, this.link('/login')),
    );
  }

  async orderStatus(m: EntityManager, order: Order) {
    const pickup = order.fulfillment === 'RETIRADA';
    // Retirada tem e-mails próprios: "pronto para retirada" (chama o cliente à loja) e "retirado".
    // Não existe "saiu para entrega" nela, e na entrega "pronto" não gera e-mail.
    const readyForPickup = pickup && order.status === 'PRONTO';
    const template =
      pickup && order.status === 'ENTREGUE'
        ? (mail: messages.OrderMail) => messages.orderPickedUp(mail)
        : ORDER_MAIL[order.status];
    if (!template && !readyForPickup) return;
    const user = await m.findOneBy(User, { id: order.customerId });
    if (!user || user.deletedAt) return;
    const lines = await m.find(OrderLine, {
      where: { orderId: order.id },
      order: { id: 'ASC' },
    });
    const mail: messages.OrderMail = {
      number: order.number,
      url: this.link(`/pedidos/${order.id}`),
      summary: {
        subtotalCents: order.subtotalCents,
        discountCents: order.discountCents,
        couponCode: order.couponCode,
        deliveryFeeCents: order.deliveryFeeCents,
        totalCents: order.totalCents,
        lines: lines.map((l) => ({
          quantity: l.quantity,
          name: l.itemName,
          details: [
            ...l.choices,
            ...l.addons.map((a) => `+ ${a}`),
            ...l.removedIngredients.map((r) => `sem ${r}`),
          ].join(' · '),
          totalCents: l.unitPriceCents * l.quantity,
        })),
      },
    };
    if (readyForPickup) {
      const { street, number, neighborhood, cep, complement } = order.address;
      const settings = await m.findOneBy(StoreSettings, { id: 1 });
      return this.enqueue(
        m,
        user.email,
        messages.orderReadyForPickup({
          ...mail,
          address: `${street}, ${number}${complement ? ` (${complement})` : ''} · ${neighborhood} · CEP ${cep}`,
          instructions: settings?.pickupInstructions ?? undefined,
        }),
      );
    }
    await this.enqueue(m, user.email, template!(mail, order));
  }

  private async enqueue(
    m: EntityManager,
    recipient: string,
    content: EmailContent,
  ) {
    const { subject, text, html } = renderEmail(content);
    const now = new Date();
    await m.insert(EmailOutbox, {
      recipient,
      subject,
      body: text,
      html,
      state: 'PENDENTE',
      attempts: 0,
      nextAttemptAt: now,
      createdAt: now,
    });
  }
}
