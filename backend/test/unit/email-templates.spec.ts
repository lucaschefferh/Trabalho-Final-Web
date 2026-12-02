import { brl, renderEmail } from '../../src/templates/email/layout.js';
import * as messages from '../../src/templates/email/messages.js';

const order: messages.OrderMail = {
  number: 1001,
  url: 'http://localhost:5173/pedidos/o1',
  summary: {
    lines: [
      {
        quantity: 2,
        name: 'Smash <b>Clássico</b>',
        details: 'Ao ponto',
        totalCents: 5600,
      },
    ],
    subtotalCents: 5600,
    discountCents: 500,
    couponCode: 'DESC5',
    deliveryFeeCents: 0,
    totalCents: 5100,
  },
};

describe('e-mails', () => {
  it('formata dinheiro em reais', () => {
    expect(brl(123456)).toBe('R$ 1.234,56');
  });

  it('o e-mail do pedido tem resumo e botão no HTML e no texto', () => {
    const mail = renderEmail(messages.orderPaid(order));
    expect(mail.subject).toBe('Pedido #1001 confirmado');
    for (const part of [mail.html, mail.text]) {
      expect(part).toContain('DESC5');
      expect(part).toContain('R$ 51,00');
      expect(part).toContain('Grátis');
      expect(part).toContain(order.url);
    }
    expect(mail.html).toContain('Em preparo'); // barra de etapas
  });

  it('escapa texto vindo do usuário (sem injeção de HTML)', () => {
    expect(renderEmail(messages.orderPaid(order)).html).toContain(
      'Smash &lt;b&gt;Clássico&lt;/b&gt;',
    );
    const mail = renderEmail(
      messages.confirmEmail(
        '<script>alert(1)</script>',
        '123456',
        'http://x/?a=1&b="2"',
      ),
    );
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('href="http://x/?a=1&amp;b=&quot;2&quot;"');
  });

  it('cancelamento diz se houve estorno', () => {
    expect(renderEmail(messages.orderCancelled(order, true)).text).toContain(
      'estornado',
    );
    expect(renderEmail(messages.orderCancelled(order, false)).text).toContain(
      'Nada foi cobrado',
    );
  });

  it('avaliação aponta para a seção de avaliar', () => {
    expect(messages.orderDelivered(order).button.url).toBe(
      `${order.url}#avaliar`,
    );
  });

  it('o e-mail de confirmação mostra o código no HTML e no texto, sem token no link', () => {
    const mail = renderEmail(
      messages.confirmEmail(
        'Maria',
        '482913',
        'http://localhost:5173/confirmar-email',
      ),
    );
    expect(mail.html).toContain('482913');
    expect(mail.text).toContain('Seu código: 482913');
    expect(mail.html).not.toContain('token=');
  });

  it('e-mail de senha alterada avisa o que fazer se não foi o usuário', () => {
    const mail = renderEmail(
      messages.passwordChanged('Maria', 'http://app/login'),
    );
    expect(mail.text).toContain('Maria');
    expect(mail.text).toContain('Se não foi você');
    expect(mail.html).toContain('http://app/login');
  });

  it('e-mail de pronto para retirada leva o endereço e as orientações da loja', () => {
    const mail = renderEmail(
      messages.orderReadyForPickup({
        ...order,
        address: 'Avenida Brasil, 1000 · Centro · CEP 85892-000',
        instructions: 'Retire no balcão',
      }),
    );
    expect(mail.subject).toBe('Pedido #1001 pronto para retirada');
    for (const part of [mail.text, mail.html]) {
      expect(part).toContain('Avenida Brasil, 1000');
      expect(part).toContain('Retire no balcão');
      expect(part).toContain(order.url);
    }
    expect(mail.html).not.toContain('A caminho'); // sem barra de etapas de entrega
  });

  it('sem orientações cadastradas, o e-mail de retirada continua válido', () => {
    const mail = renderEmail(
      messages.orderReadyForPickup({ ...order, address: 'Rua A, 1' }),
    );
    expect(mail.text).toContain('Rua A, 1');
    expect(mail.text).not.toContain('undefined');
  });

  it('e-mail de retirado convida a avaliar, sem falar em entregador', () => {
    const mail = renderEmail(messages.orderPickedUp(order));
    expect(mail.subject).toBe('Pedido #1001 retirado');
    expect(mail.html).toContain('#avaliar');
    expect(mail.text.toLowerCase()).not.toContain('entregador');
  });
});
