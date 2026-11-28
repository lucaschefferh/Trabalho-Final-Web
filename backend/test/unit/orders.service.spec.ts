import { OrdersService } from '../../src/services/orders.service.js';
import { order, user } from './fixtures.js';

describe('OrdersService.pay (baixa de estoque)', () => {
  const setup = (affected: number) => {
    const query = {
      update: () => query,
      set: () => query,
      where: () => query,
      execute: async () => ({ affected }),
    };
    const m: Record<string, unknown> = {
      findBy: async () => [
        { itemId: 'i1', itemName: 'Smash Clássico', quantity: 1 },
      ],
      createQueryBuilder: () => query,
      insert: vi.fn(),
      save: vi.fn(),
    };
    m.transaction = (work: (x: object) => unknown) => work(m);
    const pending = order({
      status: 'AGUARDANDO_PAGAMENTO',
      expiresAt: new Date(Date.now() + 60_000),
    });
    const lifecycle = {
      run: (work: (tx: object) => unknown) => work({ m, emit: vi.fn() }),
      lock: async () => pending,
      transition: vi.fn(),
    };
    const gateway = {
      charge: vi.fn().mockResolvedValue({ approved: false, reference: 'r' }),
    };
    const service = new OrdersService(
      {} as never,
      lifecycle as never,
      {} as never,
      gateway as never,
    );
    return { service, gateway, lifecycle, pending };
  };

  it('item esgotado recusa com 409 sem cobrar', async () => {
    const { service, gateway, lifecycle } = setup(0);
    await expect(service.pay(user(), 'o1', { method: 'PIX' })).rejects.toThrow(
      '"Smash Clássico" esgotado.',
    );
    expect(gateway.charge).not.toHaveBeenCalled();
    expect(lifecycle.transition).not.toHaveBeenCalled();
  });

  it('pagamento recusado responde 402 e o pedido continua aguardando', async () => {
    const { service, lifecycle, pending } = setup(1);
    await expect(
      service.pay(user(), 'o1', { method: 'CARTAO', cardLast4: '0000' }),
    ).rejects.toMatchObject({ status: 402 });
    expect(pending).toMatchObject({
      status: 'AGUARDANDO_PAGAMENTO',
      paymentStatus: 'RECUSADO',
    });
    expect(lifecycle.transition).not.toHaveBeenCalled();
  });
});
