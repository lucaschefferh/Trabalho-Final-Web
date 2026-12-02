import {
  toAdminView,
  toAssignedView,
  toKitchenHistoryView,
  toKitchenView,
  toOrderView,
  toQueueView,
} from '../../src/mappers/order.mapper.js';
import { toUserView } from '../../src/mappers/user.mapper.js';
import { order, user } from './fixtures.js';

// Privacidade: cada perfil recebe só o que precisa.
describe('mappers', () => {
  const details = { order: order(), lines: [], history: [], reviews: [] };

  it('cozinha recebe só o primeiro nome, sem endereço nem telefone', () => {
    const view = toKitchenView({
      ...details,
      order: order({ customerName: 'Maria' }),
    });
    expect(view.customerName).toBe('Maria');
    expect(view).not.toHaveProperty('address');
    expect(view).not.toHaveProperty('phone');
    expect(JSON.stringify(view)).not.toContain('Rua das Flores');
  });
  it('histórico da cozinha acrescenta só o horário da última mudança', () => {
    const at = new Date('2026-12-01T20:00:00Z');
    const view = toKitchenHistoryView({
      ...details,
      order: order({ statusChangedAt: at }),
    });
    expect(view.statusChangedAt).toBe(at.toISOString());
    expect(view).not.toHaveProperty('address');
  });
  it('fila de entregas mostra só o bairro', () => {
    const view = toQueueView(details);
    expect(view.neighborhood).toBe('Centro');
    expect(JSON.stringify(view)).not.toContain('Rua das Flores');
  });
  it('entrega aceita mostra endereço e primeiro nome', () => {
    expect(toAssignedView(details)).toMatchObject({
      customerName: 'Cliente',
      address: { street: 'Rua das Flores' },
    });
  });
  it('telefone do cliente só vai quando informado, e nunca na fila', () => {
    expect(
      toAssignedView(details, { customerPhone: '(45) 90000-0001' }),
    ).toMatchObject({
      customerPhone: '(45) 90000-0001',
    });
    expect(toAssignedView(details)).not.toHaveProperty('customerPhone');
    expect(toAssignedView(details, { customerPhone: '' })).not.toHaveProperty(
      'customerPhone',
    );
    expect(JSON.stringify(toQueueView(details))).not.toContain('9000');
  });
  it('fila mostra tudo do pedido, mas do cliente só o bairro', () => {
    const view = toQueueView(
      {
        ...details,
        order: order({
          couponCode: 'DESC5',
          discountCents: 500,
          paidAt: new Date('2026-12-01T20:00:00Z'),
        }),
      },
      'PIX',
    );
    expect(view).toMatchObject({
      subtotalCents: 2800,
      discountCents: 500,
      deliveryFeeCents: 500,
      freeShipping: false,
      totalCents: 3300,
      couponCode: 'DESC5',
      paymentMethod: 'PIX',
      paidAt: '2026-12-01T20:00:00.000Z',
      neighborhood: 'Centro',
    });
    for (const secret of ['address', 'customerName', 'customerPhone'])
      expect(view).not.toHaveProperty(secret);
    expect(JSON.stringify(view)).not.toContain('Rua das Flores');
  });
  it('admin e perfil não vazam dados sensíveis', () => {
    expect(toAdminView(details)).not.toHaveProperty('address');
    expect(toUserView(user())).not.toHaveProperty('passwordHash');
  });
  it('a forma de atendimento chega ao cliente, à cozinha e ao admin, e a retirada leva o endereço da loja', () => {
    const retirada = {
      ...details,
      order: order({
        fulfillment: 'RETIRADA',
        address: {
          id: '',
          cep: '85892-000',
          neighborhood: 'Centro',
          street: 'Avenida Brasil',
          number: '1000',
        },
      }),
    };
    expect(toOrderView(retirada)).toMatchObject({
      fulfillment: 'RETIRADA',
      address: { street: 'Avenida Brasil' },
    });
    expect(toKitchenView(retirada).fulfillment).toBe('RETIRADA');
    expect(toAdminView(retirada).fulfillment).toBe('RETIRADA');
    expect(toKitchenView(details).fulfillment).toBe('ENTREGA'); // padrão
  });
});
