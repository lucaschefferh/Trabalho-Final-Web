import {
  toAdminView,
  toAssignedView,
  toKitchenView,
  toQueueView,
} from '../../src/mappers/order.mapper.js';
import { toUserView } from '../../src/mappers/user.mapper.js';
import { order, user } from './fixtures.js';

// Privacidade: cada perfil recebe só o que precisa.
describe('mappers', () => {
  const details = { order: order(), lines: [], history: [], reviews: [] };

  it('cozinha não recebe nome nem endereço', () => {
    const view = toKitchenView(details);
    expect(view).not.toHaveProperty('customerName');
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
