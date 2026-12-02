import { CouponsService } from '../../src/services/coupons.service.js';
import { DeliveriesService } from '../../src/services/deliveries.service.js';
import { KitchenService } from '../../src/services/kitchen.service.js';
import { StaffService } from '../../src/services/staff.service.js';
import { fakeDb, order, user } from './fixtures.js';

const lifecycleWith = (m: object, found = order()) =>
  ({
    run: (work: (tx: object) => unknown) => work({ m, emit: vi.fn() }),
    lock: async () => found,
    transition: vi.fn(),
  }) as never;

describe('KitchenService', () => {
  it('não marca como pronto um pedido que não está em preparo', async () => {
    const service = new KitchenService(
      {} as never,
      lifecycleWith({}, order({ status: 'PAGO' })),
    );
    await expect(
      service.act('ready', user({ role: 'COZINHEIRO' }), 'o1'),
    ).rejects.toThrow(/mudou de situação/);
  });

  describe('entregar ao cliente (retirada)', () => {
    const cook = user({ role: 'COZINHEIRO' });
    const setup = (found: ReturnType<typeof order>) => {
      const lifecycle = lifecycleWith(
        { find: vi.fn().mockResolvedValue([]) },
        found,
      );
      return { lifecycle, service: new KitchenService({} as never, lifecycle) };
    };

    it('conclui a retirada: PRONTO vai para ENTREGUE pela cozinha', async () => {
      const found = order({ status: 'PRONTO', fulfillment: 'RETIRADA' });
      const { lifecycle, service } = setup(found);
      await service.act('handover', cook, 'o1');
      const transition = (
        lifecycle as unknown as { transition: ReturnType<typeof vi.fn> }
      ).transition;
      expect(transition).toHaveBeenCalledWith(
        expect.anything(),
        found,
        'ENTREGUE',
        expect.objectContaining({ kind: 'COZINHEIRO' }),
      );
    });

    it('pedido de entrega recebe 409: quem leva é o entregador', async () => {
      const { service } = setup(
        order({ status: 'PRONTO', fulfillment: 'ENTREGA' }),
      );
      await expect(service.act('handover', cook, 'o1')).rejects.toThrow(
        /é de entrega/,
      );
    });

    it('só vale com o pedido pronto', async () => {
      const { service } = setup(
        order({ status: 'EM_PREPARO', fulfillment: 'RETIRADA' }),
      );
      await expect(service.act('handover', cook, 'o1')).rejects.toThrow(
        /mudou de situação/,
      );
    });
  });
});

describe('DeliveriesService', () => {
  it('quem perde a disputa pela entrega recebe 409', async () => {
    const query = {
      update: () => query,
      set: () => query,
      where: () => query,
      execute: async () => ({ affected: 0 }),
    };
    const m = {
      createQueryBuilder: () => query,
      findOne: async () => ({ id: 'o1', fulfillment: 'ENTREGA' }),
    };
    const service = new DeliveriesService({} as never, lifecycleWith(m));
    await expect(
      service.accept(user({ role: 'ENTREGADOR' }), 'o1'),
    ).rejects.toThrow(/outro entregador/);
  });

  it('o aceite só vale para entrega: o UPDATE exclui a retirada', async () => {
    const where = vi.fn(() => query);
    const query = {
      update: () => query,
      set: () => query,
      where,
      execute: async () => ({ affected: 0 }),
    };
    const m = {
      createQueryBuilder: () => query,
      findOne: async () => ({ id: 'o1', fulfillment: 'ENTREGA' }),
    };
    await new DeliveriesService({} as never, lifecycleWith(m))
      .accept(user({ role: 'ENTREGADOR' }), 'o1')
      .catch(() => undefined);
    expect(where).toHaveBeenCalledWith(
      expect.stringContaining("fulfillment = 'ENTREGA'"),
      { id: 'o1' },
    );
  });

  it('pedido de retirada nunca é aceito: 409 explicando que é na loja', async () => {
    const query = {
      update: () => query,
      set: () => query,
      where: () => query,
      execute: async () => ({ affected: 0 }),
    };
    const m = {
      createQueryBuilder: () => query,
      findOne: async () => ({ id: 'o1', fulfillment: 'RETIRADA' }),
    };
    await expect(
      new DeliveriesService({} as never, lifecycleWith(m)).accept(
        user({ role: 'ENTREGADOR' }),
        'o1',
      ),
    ).rejects.toThrow(/retirada na loja/);
  });
});

describe('CouponsService', () => {
  it('não exclui cupom já usado', async () => {
    const m = {
      findOne: async () => ({ id: 'cp1', used: 1 }),
      delete: vi.fn(),
    };
    await expect(new CouponsService(fakeDb(m)).remove('cp1')).rejects.toThrow(
      /já foi usado/,
    );
    expect(m.delete).not.toHaveBeenCalled();
  });
});

describe('StaffService', () => {
  it('o administrador não desativa a si mesmo', async () => {
    const m = {
      findOneBy: async () => user({ id: 'u4', role: 'ADMIN' }),
      update: vi.fn(),
    };
    await expect(
      new StaffService(fakeDb(m)).setActive('u4', 'u4', false),
    ).rejects.toThrow(/própria conta/);
    expect(m.update).not.toHaveBeenCalled();
  });
});
