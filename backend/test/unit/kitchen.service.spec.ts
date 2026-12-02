import { In, IsNull, Not } from 'typeorm';
import {
  HISTORY_LIMIT,
  KitchenService,
} from '../../src/services/kitchen.service.js';
import type { OrderLifecycle } from '../../src/services/order-lifecycle.service.js';
import { fakeDb, order } from './fixtures.js';

describe('KitchenService.history', () => {
  const setup = (found: object[]) => {
    const repo = { find: vi.fn().mockResolvedValue(found) };
    const manager = { find: vi.fn().mockResolvedValue([]) };
    const service = new KitchenService(
      fakeDb(manager, repo),
      {} as OrderLifecycle,
    );
    return { repo, service };
  };

  it('busca os pedidos que saíram da fila, só os pagos, do mais recente ao mais antigo', async () => {
    const { repo, service } = setup([]);
    await service.history();
    expect(repo.find).toHaveBeenCalledWith({
      where: {
        status: In(['PRONTO', 'SAIU_PARA_ENTREGA', 'ENTREGUE', 'CANCELADO']),
        paidAt: Not(IsNull()),
      },
      order: { statusChangedAt: 'DESC' },
      take: HISTORY_LIMIT,
    });
    expect(HISTORY_LIMIT).toBe(20);
  });

  it('devolve a visão da cozinha: primeiro nome, sem endereço', async () => {
    const { service } = setup([
      order({ status: 'ENTREGUE', customerName: 'Maria' }),
    ]);
    const [item] = await service.history();
    expect(item).toMatchObject({
      number: 1001,
      status: 'ENTREGUE',
      customerName: 'Maria',
    });
    expect(item).toHaveProperty('statusChangedAt');
    expect(item).not.toHaveProperty('address');
  });
});
