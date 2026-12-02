import { ORDER_STATUSES, type OrderStatus } from '../../src/types/contract.js';
import {
  type ActorKind,
  canTransition,
  isExpired,
  ORDER_TTL_MS,
} from '../../src/rules/order-state.rules.js';

const actors: ActorKind[] = [
  'CLIENTE',
  'COZINHEIRO',
  'ENTREGADOR',
  'ADMIN',
  'SISTEMA',
];

describe('máquina de estados do pedido (PRD §6)', () => {
  it('só permite exatamente as transições da tabela', () => {
    const allowed = ORDER_STATUSES.flatMap((from) =>
      ORDER_STATUSES.flatMap((to) =>
        actors
          .filter((a) => canTransition(from, to, a))
          .map((a) => `${from}>${to}:${a}`),
      ),
    );
    const cancel = (from: OrderStatus, ...who: ActorKind[]) =>
      who.map((a) => `${from}>CANCELADO:${a}`);
    expect(allowed.sort()).toEqual(
      [
        'AGUARDANDO_PAGAMENTO>PAGO:SISTEMA',
        'PAGO>EM_PREPARO:COZINHEIRO',
        'EM_PREPARO>PRONTO:COZINHEIRO',
        'PRONTO>SAIU_PARA_ENTREGA:ENTREGADOR',
        'SAIU_PARA_ENTREGA>ENTREGUE:ENTREGADOR',
        ...cancel('AGUARDANDO_PAGAMENTO', 'CLIENTE', 'ADMIN', 'SISTEMA'),
        ...cancel('PAGO', 'CLIENTE', 'COZINHEIRO', 'ADMIN'),
        ...cancel('EM_PREPARO', 'COZINHEIRO', 'ADMIN'),
        ...cancel('PRONTO', 'COZINHEIRO', 'ADMIN'),
        ...cancel('SAIU_PARA_ENTREGA', 'ADMIN'),
      ].sort(),
    );
  });

  it('expira só pedido não pago depois de 15 minutos', () => {
    const created = new Date('2026-11-26T12:00:00Z');
    const expiresAt = new Date(created.getTime() + ORDER_TTL_MS);
    const order = { status: 'AGUARDANDO_PAGAMENTO' as const, expiresAt };
    expect(isExpired(order, new Date('2026-11-26T12:14:59Z'))).toBe(false);
    expect(isExpired(order, new Date('2026-11-26T12:15:01Z'))).toBe(true);
    expect(
      isExpired(
        { status: 'PAGO', expiresAt },
        new Date('2026-11-27T00:00:00Z'),
      ),
    ).toBe(false);
  });
});

describe('retirada na loja: sem entregador', () => {
  it('a cozinha entrega o pedido pronto ao cliente, e só na retirada', () => {
    expect(canTransition('PRONTO', 'ENTREGUE', 'COZINHEIRO', 'RETIRADA')).toBe(
      true,
    );
    expect(canTransition('PRONTO', 'ENTREGUE', 'COZINHEIRO', 'ENTREGA')).toBe(
      false,
    );
    expect(canTransition('PRONTO', 'ENTREGUE', 'COZINHEIRO')).toBe(false); // padrão: entrega
    for (const actor of ['CLIENTE', 'ENTREGADOR', 'ADMIN', 'SISTEMA'] as const)
      expect(canTransition('PRONTO', 'ENTREGUE', actor, 'RETIRADA')).toBe(
        false,
      );
  });

  it('retirada nunca sai para entrega, e a entrega continua com o entregador', () => {
    expect(
      canTransition('PRONTO', 'SAIU_PARA_ENTREGA', 'ENTREGADOR', 'RETIRADA'),
    ).toBe(false);
    expect(
      canTransition('PRONTO', 'SAIU_PARA_ENTREGA', 'ENTREGADOR', 'ENTREGA'),
    ).toBe(true);
  });

  it('cancelamento não depende da forma de atendimento', () => {
    for (const f of ['ENTREGA', 'RETIRADA'] as const) {
      expect(canTransition('PRONTO', 'CANCELADO', 'COZINHEIRO', f)).toBe(true);
      expect(canTransition('PAGO', 'CANCELADO', 'CLIENTE', f)).toBe(true);
    }
  });
});
