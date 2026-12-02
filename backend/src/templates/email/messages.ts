import { brl, type EmailContent, type OrderSummary } from './layout.js';

// O texto de cada e-mail (PRD §7). Um por situação.

export const confirmEmail = (
  name: string,
  code: string,
  url: string,
): EmailContent => ({
  subject: 'Seu código de confirmação',
  eyebrow: 'Falta pouco',
  title: 'Confirme seu e-mail',
  paragraphs: [
    `Olá, ${name}!`,
    'Digite o código abaixo no app para ativar sua conta e fazer o primeiro pedido.',
  ],
  code,
  button: { label: 'Digitar o código', url },
  note: 'O código vale por 15 minutos. Se você não criou esta conta, ignore este e-mail.',
});

export const passwordReset = (url: string): EmailContent => ({
  subject: 'Redefinição de senha',
  eyebrow: 'Segurança',
  title: 'Crie uma nova senha',
  paragraphs: ['Recebemos um pedido para redefinir a senha da sua conta.'],
  button: { label: 'Redefinir senha', url },
  note: 'O link vale por 30 minutos e funciona uma única vez. Se não foi você, ignore este e-mail.',
});

export const passwordChanged = (name: string, url: string): EmailContent => ({
  subject: 'Sua senha foi alterada',
  eyebrow: 'Segurança',
  title: 'Senha alterada com sucesso',
  paragraphs: [
    `Olá, ${name}!`,
    'A senha da sua conta acabou de ser alterada e as sessões abertas foram encerradas. Entre novamente com a nova senha.',
  ],
  button: { label: 'Entrar', url },
  note: 'Se não foi você, redefina a senha agora pela opção "Esqueci a senha" e fale com a administração.',
});

export interface OrderMail {
  number: number;
  url: string;
  summary: OrderSummary;
}

export const orderPaid = ({
  number,
  url,
  summary,
}: OrderMail): EmailContent => ({
  subject: `Pedido #${number} confirmado`,
  eyebrow: `Pedido #${number}`,
  title: 'Pagamento confirmado',
  paragraphs: [
    `Recebemos o pagamento de ${brl(summary.totalCents)}. A cozinha já pode começar.`,
  ],
  step: 0,
  order: summary,
  button: { label: 'Acompanhar pedido', url },
});

export const orderOnTheWay = ({
  number,
  url,
  summary,
}: OrderMail): EmailContent => ({
  subject: `Pedido #${number} saiu para entrega`,
  eyebrow: `Pedido #${number}`,
  title: 'Seu pedido está a caminho',
  paragraphs: ['O entregador acabou de sair com o seu pedido.'],
  step: 2,
  order: summary,
  button: { label: 'Acompanhar entrega', url },
});

export const orderDelivered = ({
  number,
  url,
  summary,
}: OrderMail): EmailContent => ({
  subject: `Pedido #${number} entregue`,
  eyebrow: `Pedido #${number}`,
  title: 'Bom apetite!',
  paragraphs: ['Seu pedido foi entregue. Conte como foi a comida e a entrega.'],
  step: 3,
  order: summary,
  button: { label: 'Avaliar pedido', url: `${url}#avaliar` },
});

// Retirada: este e-mail é o que chama o cliente à loja. Leva o endereço e as orientações do admin.
export interface PickupMail extends OrderMail {
  address: string; // "Rua X, 100 · Centro · CEP 00000-000"
  instructions?: string;
}

export const orderReadyForPickup = ({
  number,
  url,
  summary,
  address,
  instructions,
}: PickupMail): EmailContent => ({
  subject: `Pedido #${number} pronto para retirada`,
  eyebrow: `Pedido #${number}`,
  title: 'Seu pedido está pronto!',
  paragraphs: [
    'Já pode vir buscar. Informe o número do pedido no balcão.',
    `Retire em: ${address}`,
    ...(instructions ? [instructions] : []),
  ],
  order: summary,
  button: { label: 'Ver pedido', url },
  note: 'O pagamento já foi feito: é só retirar.',
});

export const orderPickedUp = ({
  number,
  url,
  summary,
}: OrderMail): EmailContent => ({
  subject: `Pedido #${number} retirado`,
  eyebrow: `Pedido #${number}`,
  title: 'Bom apetite!',
  paragraphs: ['Pedido retirado. Conte como foi a comida.'],
  order: summary,
  button: { label: 'Avaliar pedido', url: `${url}#avaliar` },
});

export const orderCancelled = (
  { number, url, summary }: OrderMail,
  refunded: boolean,
): EmailContent => ({
  subject: `Pedido #${number} cancelado`,
  eyebrow: `Pedido #${number}`,
  title: 'Pedido cancelado',
  paragraphs: [
    refunded
      ? `O pagamento de ${brl(summary.totalCents)} foi estornado.`
      : 'Nada foi cobrado.',
  ],
  order: summary,
  button: { label: 'Ver detalhes', url },
});
