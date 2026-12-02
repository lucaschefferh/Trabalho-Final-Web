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

describe('OrdersService.quote: entrega ou retirada', () => {
  const setup = () => {
    const found: string[] = [];
    const m = {
      findOneBy: vi.fn(async (entity: { name: string }) => {
        found.push(entity.name);
        return null;
      }),
      findBy: vi.fn().mockResolvedValue([]),
      countBy: vi.fn().mockResolvedValue(0),
    };
    const settings = {
      pickup: vi
        .fn()
        .mockResolvedValue({
          cep: '85892-000',
          neighborhood: 'Centro',
          street: 'Avenida Brasil',
          number: '1000',
        }),
      deliverySettings: vi
        .fn()
        .mockResolvedValue({
          freeShippingMinCents: 8000,
          bands: [],
          zones: [],
        }),
    };
    const service = new OrdersService(
      { manager: m } as never,
      {} as never,
      settings as never,
      {} as never,
    );
    const lines = [
      {
        itemId: 'i1',
        quantity: 1,
        choiceIds: [],
        addonIds: [],
        removedIngredients: [],
      },
    ];
    return { service, found, settings, lines };
  };

  it('entrega sem endereço é recusada antes de qualquer consulta (o filtro por id não pode ser ignorado)', async () => {
    const { service, found, lines } = setup();
    await expect(
      service.quote(user(), { lines, fulfillment: 'ENTREGA' }),
    ).rejects.toThrow('Endereço inválido.');
    await expect(service.quote(user(), { lines })).rejects.toThrow(
      'Endereço inválido.',
    );
    expect(found).not.toContain('Address');
  });

  it('retirada não busca endereço do cliente: usa o da loja', async () => {
    const { service, found, settings, lines } = setup();
    // o item não existe no mock: o erro vem do carrinho, depois da etapa de endereço
    await expect(
      service.quote(user(), { lines, fulfillment: 'RETIRADA' }),
    ).rejects.toThrow(/Item não encontrado/);
    expect(found).not.toContain('Address');
    expect(settings.pickup).toHaveBeenCalledTimes(1);
  });
});
