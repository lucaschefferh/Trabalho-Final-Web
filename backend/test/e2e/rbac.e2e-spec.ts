import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Role } from '../../src/types/contract.js';
import { startApp, type TestApp } from './helpers.js';

// Matriz de acesso do contrato (docs/contrato-api.md): quem pode chamar cada rota.
const ALL: Role[] = ['CLIENTE', 'COZINHEIRO', 'ENTREGADOR', 'ADMIN'];
const C: Role[] = ['CLIENTE'];
const K: Role[] = ['COZINHEIRO'];
const E: Role[] = ['ENTREGADOR'];
const A: Role[] = ['ADMIN'];
const PUBLIC = null;

const ROUTES: [string, string, Role[] | null][] = [
  ['GET', '/health', PUBLIC],
  ['GET', '/menu', PUBLIC],
  ['GET', '/store/status', PUBLIC],
  ['GET', '/delivery/neighborhoods', PUBLIC],
  ['POST', '/auth/register', PUBLIC],
  ['POST', '/auth/confirm-email', PUBLIC],
  ['POST', '/auth/resend-confirmation', PUBLIC],
  ['POST', '/auth/login', PUBLIC],
  ['POST', '/auth/refresh', PUBLIC],
  ['POST', '/auth/logout', PUBLIC],
  ['POST', '/auth/forgot-password', PUBLIC],
  ['POST', '/auth/reset-password', PUBLIC],

  ['GET', '/me', ALL],
  ['PATCH', '/me', C],
  ['PUT', '/me/password', C],
  ['DELETE', '/me', C],
  ['GET', '/me/addresses', C],
  ['POST', '/me/addresses', C],
  ['PUT', '/me/addresses/{id}', C],
  ['DELETE', '/me/addresses/{id}', C],

  ['POST', '/orders/quote', C],
  ['POST', '/orders', C],
  ['POST', '/orders/{id}/pay', C],
  ['POST', '/orders/{id}/cancel', C],
  ['POST', '/orders/{id}/reviews', C],
  ['GET', '/orders', C],
  ['GET', '/orders/{id}', C],

  ['GET', '/kitchen/orders', K],
  ['GET', '/kitchen/orders/history', K],
  ['POST', '/kitchen/orders/{id}/start', K],
  ['POST', '/kitchen/orders/{id}/ready', K],
  ['POST', '/kitchen/orders/{id}/handover', K],
  ['POST', '/kitchen/orders/{id}/cancel', K],

  ['GET', '/deliveries/queue', E],
  ['GET', '/deliveries/mine', E],
  ['POST', '/deliveries/{id}/accept', E],
  ['POST', '/deliveries/{id}/deliver', E],

  ['GET', '/events/me', C],
  ['GET', '/events/kitchen', K],
  ['GET', '/events/delivery', E],
  ['GET', '/events/admin', A],

  ['GET', '/admin/reports', A],
  ['GET', '/admin/orders', A],
  ['POST', '/admin/orders/{id}/cancel', A],
  ['GET', '/admin/menu', A],
  ['POST', '/admin/items', A],
  ['PUT', '/admin/items/{id}', A],
  ['POST', '/admin/categories', A],
  ['PUT', '/admin/categories/{id}', A],
  ['DELETE', '/admin/categories/{id}', A],
  ['GET', '/admin/coupons', A],
  ['POST', '/admin/coupons', A],
  ['PUT', '/admin/coupons/{id}', A],
  ['DELETE', '/admin/coupons/{id}', A],
  ['GET', '/admin/delivery', A],
  ['PUT', '/admin/delivery', A],
  ['GET', '/admin/hours', A],
  ['PUT', '/admin/hours', A],
  ['GET', '/admin/staff', A],
  ['POST', '/admin/staff', A],
  ['PUT', '/admin/staff/{id}/active', A],
];

describe('RBAC (acesso por papel)', () => {
  let t: TestApp;
  beforeAll(async () => (t = await startApp()));
  afterAll(() => t.app.close());

  it('a matriz cobre todas as rotas da API (rota nova sem regra quebra o teste)', () => {
    const document = SwaggerModule.createDocument(
      t.app,
      new DocumentBuilder().build(),
    );
    const registered = Object.entries(document.paths).flatMap(([path, ops]) =>
      Object.keys(ops).map((method) => `${method.toUpperCase()} ${path}`),
    );
    expect(registered.sort()).toEqual(
      ROUTES.map(([m, p]) => `${m} ${p}`).sort(),
    );
  });

  it.each(ROUTES.filter(([, , roles]) => roles))(
    '%s %s',
    async (method, path, roles) => {
      const url = path.replace('{id}', 'inexistente');
      expect((await t.call(method, url)).status, 'sem token').toBe(401);
      expect(
        (await t.call(method, url, { token: 'token-falso' })).status,
        'token inválido',
      ).toBe(401);

      for (const role of ALL) {
        const allowed = roles!.includes(role);
        if (allowed && method === 'DELETE' && path === '/me') continue; // apagaria a conta de teste
        const { status } = await t.call(method, url, { token: t.tokens[role] });
        if (allowed)
          expect([401, 403], `${role} deveria acessar`).not.toContain(status);
        else expect(status, `${role} não deveria acessar`).toBe(403);
      }
    },
  );

  it.each(ROUTES.filter(([, , roles]) => !roles))(
    '%s %s é pública',
    async (method, path) => {
      const { status, body } = await t.call(method, path, {
        body: method === 'POST' ? {} : undefined,
      });
      // refresh sem cookie responde 401 por regra própria, não pelo guard
      if (path === '/auth/refresh')
        expect(body.message).toBe('Sessão expirada.');
      else expect([401, 403]).not.toContain(status);
    },
  );

  it('token na query só vale nos endpoints de eventos', async () => {
    const q = `?access_token=${t.tokens.ADMIN}`;
    expect((await t.call('GET', `/events/admin${q}`)).status).toBe(200);
    expect((await t.call('GET', `/events/kitchen${q}`)).status).toBe(403);
    expect((await t.call('GET', `/admin/staff${q}`)).status).toBe(401);
  });

  it('erros saem no formato do contrato', async () => {
    const { body } = await t.call('GET', '/admin/staff', {
      token: t.tokens.CLIENTE,
    });
    expect(body).toEqual({
      statusCode: 403,
      message: 'Sem permissão.',
      error: 'Forbidden',
    });
  });

  it('não dá para virar administrador pelo cadastro público', async () => {
    const { status } = await t.call('POST', '/auth/register', {
      body: {
        name: 'Intruso',
        email: 'intruso@demo.com',
        phone: '(45) 90000-1111',
        password: '123456',
        consent: true,
        role: 'ADMIN',
        address: {
          cep: '85000-000',
          neighborhood: 'Centro',
          street: 'Rua A',
          number: '1',
        },
      },
    });
    expect(status).toBe(422);
  });

  it('um cliente não enxerga o pedido de outro', async () => {
    const order = await t.call('POST', '/orders', {
      token: t.tokens.CLIENTE,
      body: {
        addressId: 'ad1',
        lines: [
          {
            itemId: 'i9',
            quantity: 1,
            choiceIds: [],
            addonIds: [],
            removedIngredients: [],
          },
        ],
      },
    });
    expect(order.status).toBe(201);
    const reg = await t.call('POST', '/auth/register', {
      body: {
        name: 'Outra Pessoa',
        email: 'outra@demo.com',
        phone: '(45) 90000-2222',
        password: '123456',
        consent: true,
        address: {
          cep: '85000-000',
          neighborhood: 'Centro',
          street: 'Rua B',
          number: '2',
        },
      },
    });
    await t.call('POST', '/auth/confirm-email', {
      body: { email: 'outra@demo.com', code: reg.body.confirmCode },
    });
    const other = await t.login('outra@demo.com');
    expect(
      (await t.call('GET', `/orders/${order.body.id}`, { token: other }))
        .status,
    ).toBe(404);
    expect(
      (
        await t.call('POST', `/orders/${order.body.id}/cancel`, {
          token: other,
        })
      ).status,
    ).toBe(404);
    expect((await t.call('GET', '/orders', { token: other })).body).toEqual([]);
    // nem usar o endereço de outro
    expect(
      (
        await t.call('POST', '/orders/quote', {
          token: other,
          body: {
            addressId: 'ad1',
            lines: [
              {
                itemId: 'i9',
                quantity: 1,
                choiceIds: [],
                addonIds: [],
                removedIngredients: [],
              },
            ],
          },
        })
      ).status,
    ).toBe(422);
  });

  it('desativar um usuário derruba o acesso na hora, e o admin não desativa a si mesmo', async () => {
    const cook = await t.login('cozinha@demo.com');
    expect(
      (
        await t.call('PUT', '/admin/staff/u2/active', {
          token: t.tokens.ADMIN,
          body: { active: false },
        })
      ).status,
    ).toBe(200);
    expect(
      (await t.call('GET', '/kitchen/orders', { token: cook })).status,
    ).toBe(401);
    const denied = await t.call('POST', '/auth/login', {
      body: { email: 'cozinha@demo.com', password: '123456' },
    });
    expect(denied).toMatchObject({
      status: 403,
      body: { message: expect.stringMatching(/Conta desativada/) },
    });
    expect(
      (
        await t.call('PUT', '/admin/staff/u4/active', {
          token: t.tokens.ADMIN,
          body: { active: false },
        })
      ).status,
    ).toBe(409);
  });
});
