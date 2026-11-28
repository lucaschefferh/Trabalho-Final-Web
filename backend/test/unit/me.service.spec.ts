import { MeService } from '../../src/services/me.service.js';
import { fakeDb, order, user } from './fixtures.js';

describe('MeService.deleteAccount', () => {
  const managerWith = (hasActiveOrder: boolean) => ({
    findOne: vi.fn().mockResolvedValue(user()),
    existsBy: vi.fn().mockResolvedValue(hasActiveOrder),
    findBy: vi.fn().mockResolvedValue([order({ status: 'ENTREGUE' })]),
    update: vi.fn(),
    delete: vi.fn(),
  });

  it('bloqueia a exclusão com pedido ativo e não altera nada', async () => {
    const m = managerWith(true);
    await expect(new MeService(fakeDb(m)).deleteAccount('u1')).rejects.toThrow(
      /pedido em andamento/,
    );
    expect(m.update).not.toHaveBeenCalled();
    expect(m.delete).not.toHaveBeenCalled();
  });

  it('anonimiza o usuário e os pedidos antigos', async () => {
    const m = managerWith(false);
    await new MeService(fakeDb(m)).deleteAccount('u1');
    const writes = JSON.stringify(m.update.mock.calls.map((c) => c[2]));
    expect(writes).toContain('Cliente removido');
    expect(writes).toContain('@anonimo.invalid');
    expect(writes).not.toContain('Rua das Flores');
  });
});
