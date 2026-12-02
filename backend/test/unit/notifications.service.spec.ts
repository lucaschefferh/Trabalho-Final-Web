import type { ConfigService } from '@nestjs/config';
import { NotificationsService } from '../../src/services/notifications.service.js';
import { order, user } from './fixtures.js';

// Quais e-mails saem em cada situação, para entrega e para retirada.
describe('NotificationsService.orderStatus', () => {
  const setup = (instructions: string | null = 'Retire no balcão') => {
    const insert = vi.fn();
    const m = {
      findOneBy: vi.fn(async (entity: { name: string }) =>
        entity.name === 'User'
          ? user()
          : { id: 1, pickupInstructions: instructions },
      ),
      find: vi.fn().mockResolvedValue([]),
      insert,
    };
    const service = new NotificationsService({
      get: () => undefined,
    } as unknown as ConfigService);
    const send = (o: Parameters<typeof order>[0]) =>
      service.orderStatus(m as never, order(o));
    const sent = () =>
      insert.mock.calls.map(
        ([, row]) =>
          row as { recipient: string; subject: string; body: string },
      );
    return { send, sent };
  };

  it('retirada pronta: chama o cliente à loja com endereço e orientações', async () => {
    const { send, sent } = setup();
    await send({ status: 'PRONTO', fulfillment: 'RETIRADA' });
    const [mail] = sent();
    expect(mail.recipient).toBe('cliente@demo.com');
    expect(mail.subject).toMatch(/pronto para retirada/);
    expect(mail.body).toContain('Rua das Flores, 100'); // endereço gravado no pedido
    expect(mail.body).toContain('Retire no balcão');
  });

  it('retirada pronta sem orientações cadastradas: e-mail sai sem a linha extra', async () => {
    const { send, sent } = setup(null);
    await send({ status: 'PRONTO', fulfillment: 'RETIRADA' });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].body).not.toContain('null');
  });

  it('entrega pronta não gera e-mail (o cliente só é avisado quando sai para entrega)', async () => {
    const { send, sent } = setup();
    await send({ status: 'PRONTO', fulfillment: 'ENTREGA' });
    expect(sent()).toHaveLength(0);
  });

  it('retirada concluída vira "retirado"; entrega concluída continua "entregue"', async () => {
    const { send, sent } = setup();
    await send({ status: 'ENTREGUE', fulfillment: 'RETIRADA' });
    await send({ status: 'ENTREGUE', fulfillment: 'ENTREGA' });
    expect(sent().map((e) => e.subject)).toEqual([
      expect.stringMatching(/retirado/),
      expect.stringMatching(/entregue/),
    ]);
  });

  it('pago e cancelado continuam iguais nas duas formas', async () => {
    const { send, sent } = setup();
    for (const fulfillment of ['ENTREGA', 'RETIRADA'] as const)
      for (const status of ['PAGO', 'CANCELADO'] as const)
        await send({ status, fulfillment });
    expect(sent()).toHaveLength(4);
  });
});
