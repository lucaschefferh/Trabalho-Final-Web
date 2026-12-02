// pnpm mail:preview → gera cada e-mail com dados de exemplo, grava em ./mail-preview (para abrir no navegador)
// e envia ao SMTP configurado (MailHog). Use para ajustar o visual sem fazer pedidos.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createTransport, isLocalSmtp } from '../../services/mail.transport.js';
import { type EmailContent, renderEmail } from './layout.js';
import * as messages from './messages.js';

for (const file of ['.env', '../.env'])
  if (existsSync(file)) process.loadEnvFile(file);

const order: messages.OrderMail = {
  number: 1001,
  url: `${process.env.APP_URL ?? 'http://localhost:5173'}/pedidos/exemplo`,
  summary: {
    lines: [
      {
        quantity: 2,
        name: 'Smash Clássico',
        details: 'Ao ponto · + Bacon · sem Cebola',
        totalCents: 6400,
      },
      {
        quantity: 1,
        name: 'Batata Rústica',
        details: 'Maionese de ervas',
        totalCents: 1400,
      },
    ],
    subtotalCents: 7800,
    discountCents: 780,
    couponCode: 'BEMVINDO10',
    deliveryFeeCents: 500,
    totalCents: 7520,
  },
};
const app = process.env.APP_URL ?? 'http://localhost:5173';
const examples: Record<string, EmailContent> = {
  confirmacao: messages.confirmEmail(
    'Maria',
    '482913',
    `${app}/confirmar-email`,
  ),
  senha: messages.passwordReset(`${app}/redefinir-senha?token=exemplo`),
  'senha-alterada': messages.passwordChanged('Maria', `${app}/login`),
  'pedido-pago': messages.orderPaid(order),
  'saiu-para-entrega': messages.orderOnTheWay(order),
  entregue: messages.orderDelivered(order),
  cancelado: messages.orderCancelled(order, true),
};

mkdirSync('mail-preview', { recursive: true });
// Os exemplos vão para um endereço @demo.com: só são enviados a um SMTP local (MailHog).
const smtp = isLocalSmtp(process.env.SMTP_HOST)
  ? createTransport((key) => process.env[key])
  : null;
let sent = 0;
for (const [name, content] of Object.entries(examples)) {
  const mail = renderEmail(content);
  writeFileSync(`mail-preview/${name}.html`, mail.html);
  if (!smtp) continue;
  try {
    await smtp.sendMail({
      from: process.env.MAIL_FROM,
      to: 'preview@demo.com',
      ...mail,
    });
    sent++;
  } catch (error) {
    console.log(
      `SMTP indisponível (${(error as { code?: string }).code ?? 'erro'}). O MailHog está rodando? (pnpm mail)`,
    );
    break;
  }
}
console.log(
  `${Object.keys(examples).length} arquivos em backend/mail-preview/ · ${sent} enviados ao SMTP.`,
);
