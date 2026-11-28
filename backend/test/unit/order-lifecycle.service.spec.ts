import { Coupon, CouponUsage, MenuItem } from '../../src/models/index.js';
import {
  actorOf,
  OrderLifecycle,
  quantities,
  SYSTEM,
} from '../../src/services/order-lifecycle.service.js';
import { order, user } from './fixtures.js';

const setup = () => {
  const m = {
    findBy: vi.fn(async (entity: { name: string }) =>
      entity.name === 'OrderLine'
        ? [
            { itemId: 'i1', quantity: 2 },
            { itemId: 'i1', quantity: 1 },
          ]
        : [{ id: 1, gatewayRef: 'mock-1' }],
    ),
    findOneBy: vi.fn().mockResolvedValue({ id: 5, couponId: 'cp1' }),
    increment: vi.fn(),
    decrement: vi.fn(),
    delete: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
    save: vi.fn(),
  };
  const gateway = { refund: vi.fn() };
  const notifications = { orderStatus: vi.fn() };
  const lifecycle = new OrderLifecycle(
    {} as never,
    {} as never,
    notifications as never,
    gateway as never,
  );
  const emit = vi.fn();
  return { m, gateway, emit, lifecycle, tx: { m: m as never, emit } };
};

describe('OrderLifecycle', () => {
  it('soma as quantidades por item em ordem fixa', () => {
    expect(
      quantities([
        { itemId: 'b', quantity: 1 },
        { itemId: 'a', quantity: 2 },
        { itemId: 'b', quantity: 3 },
      ]),
    ).toEqual([
      ['a', 2],
      ['b', 4],
    ]);
  });

  it('cancelar pedido pago devolve estoque, libera o cupom e estorna', async () => {
    const { lifecycle, tx, m, gateway, emit } = setup();
    const paid = order();
    await lifecycle.cancel(tx, paid, actorOf(user()));
    expect(m.increment).toHaveBeenCalledWith(
      MenuItem,
      { id: 'i1' },
      'stock',
      3,
    );
    expect(m.delete).toHaveBeenCalledWith(CouponUsage, 5);
    expect(m.decrement).toHaveBeenCalledWith(Coupon, { id: 'cp1' }, 'used', 1);
    expect(gateway.refund).toHaveBeenCalledWith('mock-1');
    expect(paid).toMatchObject({
      status: 'CANCELADO',
      paymentStatus: 'ESTORNADO',
    });
    expect(emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'order.status' }),
    );
  });

  it('cancelar pedido não pago não devolve nada', async () => {
    const { lifecycle, tx, m, gateway } = setup();
    const pending = order({
      status: 'AGUARDANDO_PAGAMENTO',
      paymentStatus: 'PENDENTE',
    });
    await lifecycle.cancel(tx, pending, SYSTEM);
    expect(m.increment).not.toHaveBeenCalled();
    expect(gateway.refund).not.toHaveBeenCalled();
    expect(pending.paymentStatus).toBe('PENDENTE');
  });

  it('recusa transição fora da tabela', async () => {
    const { lifecycle, tx, m } = setup();
    await expect(
      lifecycle.transition(tx, order({ status: 'ENTREGUE' }), 'PRONTO', SYSTEM),
    ).rejects.toThrow(/mudou/);
    expect(m.save).not.toHaveBeenCalled();
  });

  it('o histórico não guarda o nome do cliente', () => {
    expect(actorOf(user()).label).toBe('Cliente');
  });
});
