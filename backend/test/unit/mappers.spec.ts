import {
  toAdminView,
  toAssignedView,
  toKitchenHistoryView,
  toKitchenView,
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
  it('admin e perfil não vazam dados sensíveis', () => {
    expect(toAdminView(details)).not.toHaveProperty('address');
    expect(toUserView(user())).not.toHaveProperty('passwordHash');
  });
});
