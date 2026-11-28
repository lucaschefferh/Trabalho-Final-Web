import nodemailer from 'nodemailer';

// Conexão SMTP a partir das variáveis de ambiente. Na demonstração é o MailHog (127.0.0.1:1025, sem senha).
// Devolve null quando não há servidor configurado.
export function createTransport(get: (key: string) => string | undefined) {
  const host = get('SMTP_HOST');
  if (!host) return null;
  const port = Number(get('SMTP_PORT') || 1025);
  const user = get('SMTP_USER');
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    ...(user && { auth: { user, pass: get('SMTP_PASS') } }),
    connectionTimeout: 5000,
  });
}

export const isLocalSmtp = (host: string | undefined) =>
  ['127.0.0.1', 'localhost', '::1', 'mailhog'].includes(host ?? '');

// demo.com é um domínio de terceiros: as contas de demonstração nunca recebem e-mail de verdade.
export const isBlockedRecipient = (
  recipient: string,
  host: string | undefined,
) => /@demo\.com$/i.test(recipient) && !isLocalSmtp(host);
