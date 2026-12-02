import { DeliveriesService } from '../../src/services/deliveries.service.js';
import type { OrderLifecycle } from '../../src/services/order-lifecycle.service.js';
import { fakeDb, order, user } from './fixtures.js';

// Telefone do cliente para o entregador: só em entrega em andamento, buscado do usuário (o pedido não o guarda).
describe('DeliveriesService.mine: telefone do cliente', () => {
  const setup = (orders: object[], phone = '(45) 90000-0001') => {
    const userFind = vi.fn().mockResolvedValue([user({ phone })]);
    const manager = {
      // loadDetails consulta linhas, histórico e avaliações; só User interessa aqui.
      find: vi.fn((entity: { name: string }) =>
        entity.name === 'User' ? userFind() : Promise.resolve([]),
      ),
    };
    const repo = { find: vi.fn().mockResolvedValue(orders) };
    const service = new DeliveriesService(
      fakeDb(manager, repo),
      {} as OrderLifecycle,
    );
    return { service, manager };
  };
  const userQueries = (m: { find: ReturnType<typeof vi.fn> }) =>
    m.find.mock.calls.filter(([entity]) => entity.name === 'User');

  it('mostra o telefone na entrega em andamento', async () => {
    const { service } = setup([order({ status: 'SAIU_PARA_ENTREGA' })]);
    const [item] = await service.mine('c1');
    expect(item.customerPhone).toBe('(45) 90000-0001');
    expect(item.address.street).toBe('Rua das Flores');
  });

  it('não mostra o telefone depois de entregue e nem consulta o usuário', async () => {
    const { service, manager } = setup([order({ status: 'ENTREGUE' })]);
    const [item] = await service.mine('c1');
    expect(item).not.toHaveProperty('customerPhone');
    expect(userQueries(manager)).toHaveLength(0);
  });

  it('conta anonimizada (telefone vazio) não mostra nada', async () => {
    const { service } = setup([order({ status: 'SAIU_PARA_ENTREGA' })], '');
    const [item] = await service.mine('c1');
    expect(item).not.toHaveProperty('customerPhone');
  });

  it('busca os telefones de todas as entregas ativas numa consulta só', async () => {
    const { service, manager } = setup([
      order({ id: 'a', status: 'SAIU_PARA_ENTREGA' }),
      order({ id: 'b', status: 'SAIU_PARA_ENTREGA' }),
      order({ id: 'c', status: 'ENTREGUE' }),
    ]);
    await service.mine('c1');
    expect(userQueries(manager)).toHaveLength(1);
  });
});

describe('DeliveriesService.queue: tudo do pedido, nada do cliente', () => {
  it('traz a forma de pagamento aprovado e os valores, sem endereço, nome ou telefone', async () => {
    const manager = {
      find: vi.fn((entity: { name: string }) =>
        Promise.resolve(
          entity.name === 'Payment' ? [{ orderId: 'o1', method: 'PIX' }] : [],
        ),
      ),
    };
    const repo = {
      find: vi
        .fn()
        .mockResolvedValue([
          order({ couponCode: 'DESC5', discountCents: 500 }),
        ]),
    };
    const service = new DeliveriesService(
      fakeDb(manager, repo),
      {} as OrderLifecycle,
    );
    const [item] = await service.queue();
    expect(item).toMatchObject({
      paymentMethod: 'PIX',
      subtotalCents: 2800,
      discountCents: 500,
      couponCode: 'DESC5',
      neighborhood: 'Centro',
    });
    for (const secret of ['address', 'customerName', 'customerPhone'])
      expect(item).not.toHaveProperty(secret);
    expect(
      manager.find.mock.calls.filter(([e]) => e.name === 'Payment'),
    ).toHaveLength(1);
  });

  it('fila vazia não consulta pagamentos', async () => {
    const manager = { find: vi.fn().mockResolvedValue([]) };
    const service = new DeliveriesService(
      fakeDb(manager, { find: vi.fn().mockResolvedValue([]) }),
      {} as OrderLifecycle,
    );
    expect(await service.queue()).toEqual([]);
    expect(manager.find).not.toHaveBeenCalled();
  });
});

describe('DeliveriesService.queue: retirada nunca chega ao entregador', () => {
  it('só consulta pedidos prontos de entrega', async () => {
    const repo = { find: vi.fn().mockResolvedValue([]) };
    const service = new DeliveriesService(
      fakeDb({ find: vi.fn().mockResolvedValue([]) }, repo),
      {} as OrderLifecycle,
    );
    await service.queue();
    expect(repo.find).toHaveBeenCalledWith({
      where: { status: 'PRONTO', fulfillment: 'ENTREGA' },
      order: { readyAt: 'ASC' },
    });
  });
});
