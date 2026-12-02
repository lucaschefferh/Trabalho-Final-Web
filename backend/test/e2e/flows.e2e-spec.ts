import { startApp, type TestApp } from './helpers.js';

const line = (itemId: string, quantity = 1, extra = {}) => ({
  itemId,
  quantity,
  choiceIds: [] as string[],
  addonIds: [] as string[],
  removedIngredients: [] as string[],
  ...extra,
});
const burger = (quantity = 1) => line('i1', quantity, { choiceIds: ['o2'] }); // R$ 28,00
const PIX = { method: 'PIX' };

// Fluxos críticos contra banco real. Os testes são sequenciais e compartilham o estado.
describe('fluxos do contrato', () => {
  let t: TestApp;
  let courier2: string;
  const client = () => ({ token: t.tokens.CLIENTE });
  const admin = () => ({ token: t.tokens.ADMIN });
  const kitchen = () => ({ token: t.tokens.COZINHEIRO });
  const courier = () => ({ token: t.tokens.ENTREGADOR });

  beforeAll(async () => {
    t = await startApp();
    courier2 = await t.login('entregador2@demo.com');
  });
  afterAll(() => t.app.close());

  const stock = async (id: string) =>
    (await t.call('GET', '/admin/menu', admin())).body.items.find(
      (i: { id: string }) => i.id === id,
    ).stock as number;
  const coupon = async (code: string) =>
    (await t.call('GET', '/admin/coupons', admin())).body.find(
      (c: { code: string }) => c.code === code,
    );
  const create = async (
    lines: unknown[],
    couponCode?: string,
    token = t.tokens.CLIENTE,
  ) => {
    const reply = await t.call('POST', '/orders', {
      token,
      body: { addressId: 'ad1', lines, couponCode },
    });
    expect(reply.status, JSON.stringify(reply.body)).toBe(201);
    return reply.body;
  };
  const pay = (id: string, body: object = PIX) =>
    t.call('POST', `/orders/${id}/pay`, { ...client(), body });

  it('cadastro exige confirmação; refresh gira o cookie; recuperação de senha é de uso único', async () => {
    const account = {
      name: 'Maria Silva',
      email: 'Maria@Demo.com',
      phone: '(45) 99999-0000',
      password: 'senha123',
      consent: true,
      address: {
        cep: '85000-000',
        neighborhood: 'Centro',
        street: 'Rua das Rosas',
        number: '10',
      },
    };
    const reg = await t.call('POST', '/auth/register', { body: account });
    expect(reg.status).toBe(201);
    expect(
      (await t.call('POST', '/auth/register', { body: account })).status,
    ).toBe(409);

    const creds = { email: 'maria@demo.com', password: 'senha123' };
    expect(await t.call('POST', '/auth/login', { body: creds })).toMatchObject({
      status: 403,
      body: { message: 'EMAIL_NAO_CONFIRMADO' },
    });
    const confirm = (code: string) =>
      t.call('POST', '/auth/confirm-email', {
        body: { email: creds.email, code },
      });
    const wrong = reg.body.confirmCode === '000000' ? '111111' : '000000';
    expect((await confirm('12ab')).status).toBe(422);
    for (let i = 0; i < 5; i++)
      expect(await confirm(wrong)).toMatchObject({
        status: 400,
        body: { message: 'Código inválido ou expirado.' },
      });
    expect((await confirm(reg.body.confirmCode)).status).toBe(400); // esgotou as tentativas

    // Reenvio (1 por minuto) gera um código novo.
    await t.db.query(
      `UPDATE email_verification_tokens SET "createdAt" = now() - interval '2 minutes'`,
    );
    expect(
      (
        await t.call('POST', '/auth/resend-confirmation', {
          body: { email: creds.email },
        })
      ).status,
    ).toBe(200);
    const [{ body: mailText }] = await t.db.query(
      `SELECT body FROM email_outbox WHERE recipient = 'maria@demo.com' ORDER BY id DESC LIMIT 1`,
    );
    const code = /Seu código: (\d{6})/.exec(mailText)![1];
    expect((await confirm(code)).status).toBe(200);
    expect((await confirm(code)).status).toBe(400); // uso único

    const first = await t.call('POST', '/auth/login', { body: creds });
    expect(first.body.user).toMatchObject({
      role: 'CLIENTE',
      email: 'maria@demo.com',
    });
    expect(first.body.user.passwordHash).toBeUndefined();
    expect(first.body.refreshToken).toBeUndefined(); // só no cookie httpOnly
    const second = await t.call('POST', '/auth/refresh', {
      cookie: first.cookie,
    });
    expect(second.status).toBe(200);
    expect(second.cookie).not.toBe(first.cookie);
    // Recarga rápida: o navegador pode abandonar a página depois de o servidor girar o token. Repetir o token
    // recém-usado vale por uma janela curta (10 s) e dá uma sessão nova; passada a janela, ele já não vale.
    const replay = await t.call('POST', '/auth/refresh', {
      cookie: first.cookie,
    });
    expect(replay.status).toBe(200);
    const ageUsedTokens = () =>
      t.db.query(
        `UPDATE refresh_tokens SET "usedAt" = now() - interval '1 minute'
         WHERE "usedAt" IS NOT NULL AND "userId" = (SELECT id FROM users WHERE email = 'maria@demo.com')`,
      );
    await ageUsedTokens();
    expect(
      (await t.call('POST', '/auth/refresh', { cookie: first.cookie })).status,
    ).toBe(401);

    // Uma sessão que acabou de girar o token: o token anterior está dentro da janela de tolerância.
    const recent = await t.call('POST', '/auth/refresh', {
      cookie: replay.cookie,
    });
    expect(recent.status).toBe(200);

    const unknown = await t.call('POST', '/auth/forgot-password', {
      body: { email: 'ninguem@demo.com' },
    });
    const known = await t.call('POST', '/auth/forgot-password', {
      body: { email: creds.email },
    });
    expect(known.body).toEqual(unknown.body);
    const [mail] = await t.db.query(
      `SELECT body FROM email_outbox WHERE subject = 'Redefinição de senha'`,
    );
    const reset = {
      body: {
        token: /token=([\w-]+)/.exec(mail.body)![1],
        password: 'novaSenha1',
      },
    };
    expect((await t.call('POST', '/auth/reset-password', reset)).status).toBe(
      200,
    );
    expect((await t.call('POST', '/auth/reset-password', reset)).status).toBe(
      400,
    );
    // As sessões caem, inclusive a que girou o token há instantes e ainda estaria na janela de tolerância.
    for (const cookie of [second.cookie, replay.cookie, recent.cookie])
      expect((await t.call('POST', '/auth/refresh', { cookie })).status).toBe(
        401,
      );

    const logged = await t.call('POST', '/auth/login', {
      body: { ...creds, password: 'novaSenha1' },
    });
    expect(
      (await t.call('POST', '/auth/logout', { cookie: logged.cookie })).status,
    ).toBe(204);
    expect(
      (await t.call('POST', '/auth/refresh', { cookie: logged.cookie })).status,
    ).toBe(401);
  });

  it('o total é calculado no servidor e campos de preço vindos do front são recusados', async () => {
    const q = await t.call('POST', '/orders/quote', {
      ...client(),
      body: { addressId: 'ad1', couponCode: 'bemvindo10', lines: [burger(5)] },
    });
    expect(q.body).toEqual({
      fulfillment: 'ENTREGA',
      subtotalCents: 14000,
      discountCents: 1400,
      deliveryFeeCents: 0,
      freeShipping: true,
      totalCents: 12600,
      couponCode: 'BEMVINDO10',
    });
    const forged = await t.call('POST', '/orders', {
      ...client(),
      body: { addressId: 'ad1', totalCents: 1, lines: [burger()] },
    });
    expect(forged.status).toBe(422);
  });

  it('ciclo completo: recusa, pagamento, cozinha, disputa entre entregadores, entrega, avaliação e relatório', async () => {
    const before = await stock('i1');
    const order = await create([burger(2)], 'DESC5');
    expect(order).toMatchObject({
      number: 1001,
      status: 'AGUARDANDO_PAGAMENTO',
      totalCents: 5600 - 500 + 500,
    });
    expect((await t.call('GET', '/kitchen/orders', kitchen())).body).toEqual(
      [],
    ); // não pago não aparece

    expect(
      (await pay(order.id, { method: 'CARTAO', cardLast4: '0000' })).status,
    ).toBe(402);
    expect(
      (await t.call('GET', `/orders/${order.id}`, client())).body,
    ).toMatchObject({
      status: 'AGUARDANDO_PAGAMENTO',
      paymentStatus: 'RECUSADO',
    });
    expect(await stock('i1')).toBe(before); // recusa não consome nada
    expect((await coupon('DESC5')).used).toBe(0);

    expect((await pay(order.id)).body).toMatchObject({
      status: 'PAGO',
      paymentStatus: 'APROVADO',
    });
    expect((await pay(order.id)).status).toBe(409);
    expect(await stock('i1')).toBe(before - 2);
    expect((await coupon('DESC5')).used).toBe(1);

    const [ticket] = (await t.call('GET', '/kitchen/orders', kitchen())).body;
    expect(ticket.id).toBe(order.id);
    expect(ticket).not.toHaveProperty('address');
    expect(ticket.customerName).toBe('Cliente'); // só o primeiro nome
    expect(JSON.stringify(ticket)).not.toContain('Cliente Demo');

    expect(
      (await t.call('POST', `/kitchen/orders/${order.id}/ready`, kitchen()))
        .status,
    ).toBe(409); // fora de ordem
    await t.call('POST', `/kitchen/orders/${order.id}/start`, kitchen());
    expect(
      (await t.call('POST', `/orders/${order.id}/cancel`, client())).status,
    ).toBe(409); // preparo começou
    expect(
      (await t.call('GET', '/kitchen/orders/history', kitchen())).body,
    ).toEqual([]); // em preparo ainda é fila, não histórico
    await t.call('POST', `/kitchen/orders/${order.id}/ready`, kitchen());
    const [done] = (await t.call('GET', '/kitchen/orders/history', kitchen()))
      .body;
    expect(done).toMatchObject({
      id: order.id,
      status: 'PRONTO',
      customerName: 'Cliente',
    });
    expect(done).not.toHaveProperty('address');
    expect(JSON.stringify(done)).not.toContain('Rua das Flores');

    const [queued] = (await t.call('GET', '/deliveries/queue', courier())).body;
    expect(queued.neighborhood).toBe('Centro');
    expect(queued).toMatchObject({
      subtotalCents: 5600,
      discountCents: 500,
      deliveryFeeCents: 500,
      totalCents: 5600,
      couponCode: 'DESC5',
    });
    expect(['PIX', 'CARTAO']).toContain(queued.paymentMethod);
    expect(queued.lines[0].itemName).toBe('Smash Clássico');
    expect(queued).not.toHaveProperty('address');
    expect(queued).not.toHaveProperty('customerName');
    expect(queued).not.toHaveProperty('customerPhone');
    expect(JSON.stringify(queued)).not.toContain('Rua das Flores');
    expect(JSON.stringify(queued)).not.toContain('90000-0001');

    const race = await Promise.all(
      [t.tokens.ENTREGADOR, courier2].map((token) =>
        t.call('POST', `/deliveries/${order.id}/accept`, { token }),
      ),
    );
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    const [winner, loser] =
      race[0].status === 200
        ? [t.tokens.ENTREGADOR, courier2]
        : [courier2, t.tokens.ENTREGADOR];
    expect(race.find((r) => r.status === 200)!.body).toMatchObject({
      customerName: 'Cliente',
      customerPhone: '(45) 90000-0001', // só o entregador que aceitou
      address: { street: 'Rua das Flores' },
    });
    expect(
      (await t.call('GET', '/deliveries/mine', { token: winner })).body[0],
    ).toMatchObject({ customerPhone: '(45) 90000-0001' });
    expect(
      (await t.call('GET', '/deliveries/mine', { token: loser })).body,
    ).toEqual([]);

    const review = (body: object) =>
      t.call('POST', `/orders/${order.id}/reviews`, { ...client(), body });
    expect((await review({ target: 'ORDER', rating: 5 })).status).toBe(409); // antes de entregue
    expect(
      (
        await t.call('POST', `/deliveries/${order.id}/deliver`, {
          token: loser,
        })
      ).status,
    ).toBe(404);
    const delivered = await t.call('POST', `/deliveries/${order.id}/deliver`, {
      token: winner,
    });
    expect(delivered.status).toBe(200);
    expect(delivered.body).not.toHaveProperty('customerPhone'); // entregue: sem telefone
    expect(
      (await t.call('GET', '/deliveries/mine', { token: winner })).body[0],
    ).not.toHaveProperty('customerPhone');
    expect((await review({ target: 'ORDER', rating: 4.5 })).status).toBe(422);
    expect(
      (await review({ target: 'ORDER', rating: 5, comment: 'Ótimo' })).status,
    ).toBe(201);
    expect((await review({ target: 'ORDER', rating: 1 })).status).toBe(409);
    expect(
      (await review({ target: 'COURIER', rating: 4 })).body.reviews,
    ).toHaveLength(2);

    const report = (await t.call('GET', '/admin/reports', admin())).body;
    expect(report).toMatchObject({
      ordersCount: 1,
      revenueCents: 5600,
      avgTicketCents: 5600,
      byStatus: { ENTREGUE: 1 },
      topItems: [{ name: 'Smash Clássico', quantity: 2 }],
      coupons: [{ code: 'DESC5', uses: 1, discountCents: 500 }],
      ratings: { orderAvg: 5, orderCount: 1, couriers: [{ avg: 4, count: 1 }] },
    });
  });

  it('cancelar pedido pago devolve estoque e cupom e estorna', async () => {
    const [before, used] = [await stock('i1'), (await coupon('DESC5')).used];
    const order = await create([burger(1)], 'DESC5');
    await pay(order.id);
    const cancelled = await t.call(
      'POST',
      `/orders/${order.id}/cancel`,
      client(),
    );
    expect(cancelled.body).toMatchObject({
      status: 'CANCELADO',
      paymentStatus: 'ESTORNADO',
    });
    expect(await stock('i1')).toBe(before);
    expect((await coupon('DESC5')).used).toBe(used);
  });

  it('dois pagamentos simultâneos não vendem além do estoque', async () => {
    const menu = (await t.call('GET', '/admin/menu', admin())).body;
    const { id, ...item } = menu.items.find(
      (i: { id: string }) => i.id === 'i9',
    );
    await t.call('PUT', `/admin/items/${id}`, {
      ...admin(),
      body: { ...item, stock: 1 },
    });
    const orders = [await create([line('i9')]), await create([line('i9')])];
    const results = await Promise.all(orders.map((o) => pay(o.id)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(results.find((r) => r.status === 409)!.body.message).toBe(
      '"Onion Rings" esgotado.',
    );
    expect(await stock('i9')).toBe(0);
  });

  it('o último uso de um cupom só é consumido uma vez', async () => {
    const created = await t.call('POST', '/admin/coupons', {
      ...admin(),
      body: {
        code: 'ULTIMO',
        kind: 'FIXED',
        value: 100,
        minOrderCents: 0,
        freeShipping: false,
        startsAt: '2020-01-01',
        expiresAt: '2030-01-01',
        maxUses: 1,
        maxUsesPerCustomer: 5,
        active: true,
      },
    });
    expect(created.status).toBe(201);
    const orders = [
      await create([burger()], 'ULTIMO'),
      await create([burger()], 'ULTIMO'),
    ];
    const results = await Promise.all(orders.map((o) => pay(o.id)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await coupon('ULTIMO')).used).toBe(1);
    expect(
      (await t.call('DELETE', `/admin/coupons/${created.body.id}`, admin()))
        .status,
    ).toBe(409);
  });

  it('pedido não pago expira em 15 minutos, sem nada a devolver', async () => {
    const before = await stock('i1');
    const order = await create([burger()]);
    await t.db.query(
      `UPDATE orders SET "expiresAt" = now() - interval '1 second' WHERE id = $1`,
      [order.id],
    );
    expect((await pay(order.id)).status).toBe(409);
    expect(
      (await t.call('GET', `/orders/${order.id}`, client())).body,
    ).toMatchObject({
      status: 'CANCELADO',
      paymentStatus: 'PENDENTE',
    });
    expect(await stock('i1')).toBe(before);
  });

  it('eventos SSE chegam ao perfil certo, depois do commit', async () => {
    const listen = async (path: string, token: string, until: string) => {
      const aborter = new AbortController();
      const response = await fetch(
        `${t.base}${path}?access_token=${token}&cid=x`,
        { signal: aborter.signal },
      );
      const reader = response.body!.getReader();
      const done = (async () => {
        let text = '';
        const timeout = setTimeout(() => aborter.abort(), 5000);
        while (!text.includes(until))
          text += new TextDecoder().decode((await reader.read()).value);
        clearTimeout(timeout);
        aborter.abort();
        return text;
      })();
      return { done };
    };
    const order = await create([burger()]);
    const cook = await listen(
      '/events/kitchen',
      t.tokens.COZINHEIRO,
      'event: order.new',
    );
    const mine = await listen(
      '/events/me',
      t.tokens.CLIENTE,
      '"status":"PAGO"',
    );
    await pay(order.id);
    expect(await cook.done).toContain(order.id);
    expect(await mine.done).toContain('event: order.status');
    await t.call('POST', `/admin/orders/${order.id}/cancel`, admin());
  });

  it('com a loja fechada o pedido não é criado', async () => {
    const hours = (await t.call('GET', '/admin/hours', admin())).body;
    const closed = hours.map((h: object) => ({ ...h, closed: true }));
    expect(
      (await t.call('PUT', '/admin/hours', { ...admin(), body: closed }))
        .status,
    ).toBe(200);
    const reply = await t.call('POST', '/orders', {
      ...client(),
      body: { addressId: 'ad1', lines: [burger()] },
    });
    expect(reply).toMatchObject({
      status: 409,
      body: { message: expect.stringMatching(/Loja fechada/) },
    });
    expect((await t.call('GET', '/store/status')).body.open).toBe(false);
    expect(
      (
        await t.call('PUT', '/admin/hours', {
          ...admin(),
          body: closed.slice(1),
        })
      ).status,
    ).toBe(422);
    await t.call('PUT', '/admin/hours', { ...admin(), body: hours });
  });

  it('validações do administrador respondem com os status do contrato', async () => {
    expect(
      (await t.call('DELETE', '/admin/categories/c1', admin())).status,
    ).toBe(409);
    expect(
      (
        await t.call('POST', '/admin/categories', {
          ...admin(),
          body: { name: 'bebidas' },
        })
      ).status,
    ).toBe(409);
    const delivery = (await t.call('GET', '/admin/delivery', admin())).body;
    const bad = { ...delivery, bands: [...delivery.bands].reverse() };
    expect(
      (await t.call('PUT', '/admin/delivery', { ...admin(), body: bad }))
        .status,
    ).toBe(422);
    expect(
      (await t.call('PUT', '/admin/delivery', { ...admin(), body: delivery }))
        .body,
    ).toEqual(delivery);
    const [first] = (await t.call('GET', '/admin/coupons', admin())).body;
    const { id: _id, used: _used, ...dup } = first;
    expect(
      (await t.call('POST', '/admin/coupons', { ...admin(), body: dup }))
        .status,
    ).toBe(409);
    const staff = {
      name: 'Novo Cozinheiro',
      email: 'novo@demo.com',
      password: '123456',
      role: 'COZINHEIRO',
    };
    expect(
      (await t.call('POST', '/admin/staff', { ...admin(), body: staff }))
        .status,
    ).toBe(201);
    expect(
      (await t.call('POST', '/admin/staff', { ...admin(), body: staff }))
        .status,
    ).toBe(409);
    expect(
      (
        await t.call('POST', '/admin/staff', {
          ...admin(),
          body: { ...staff, email: 'x@demo.com', role: 'CLIENTE' },
        })
      ).status,
    ).toBe(422);
  });

  it('retirada: sem frete e sem endereço, nunca chega ao entregador, o e-mail chama o cliente e a cozinha conclui', async () => {
    // a loja informa onde retirar (público: o checkout mostra antes de pagar)
    const status = (await t.call('GET', '/store/status')).body;
    expect(status.pickup).toMatchObject({
      street: 'Avenida Brasil',
      number: '1000',
      neighborhood: 'Centro',
    });

    // cotação sem frete e sem endereço do cliente; entrega sem endereço continua recusada
    const q = await t.call('POST', '/orders/quote', {
      ...client(),
      body: { fulfillment: 'RETIRADA', lines: [burger(1)] },
    });
    expect(q.body).toMatchObject({
      fulfillment: 'RETIRADA',
      deliveryFeeCents: 0,
      freeShipping: false,
      totalCents: q.body.subtotalCents,
    });
    expect(
      (
        await t.call('POST', '/orders/quote', {
          ...client(),
          body: { lines: [burger()] },
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await t.call('POST', '/orders/quote', {
          ...client(),
          body: { fulfillment: 'DRONE', addressId: 'ad1', lines: [burger()] },
        })
      ).status,
    ).toBe(422);

    // pedido de retirada: o "endereço" gravado é o da loja
    const created = await t.call('POST', '/orders', {
      ...client(),
      body: { fulfillment: 'RETIRADA', lines: [burger(1)] },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const order = created.body;
    expect(order).toMatchObject({
      fulfillment: 'RETIRADA',
      deliveryFeeCents: 0,
      address: { street: 'Avenida Brasil', number: '1000' },
    });
    expect((await pay(order.id)).status).toBe(200);

    await t.call('POST', `/kitchen/orders/${order.id}/start`, kitchen());
    await t.call('POST', `/kitchen/orders/${order.id}/ready`, kitchen());

    // pronta, a retirada continua na fila da cozinha (esperando o cliente) e some do histórico
    const waiting = (
      await t.call('GET', '/kitchen/orders', kitchen())
    ).body.find((o: { id: string }) => o.id === order.id);
    expect(waiting).toMatchObject({
      status: 'PRONTO',
      fulfillment: 'RETIRADA',
    });
    expect(
      (await t.call('GET', '/kitchen/orders/history', kitchen())).body.map(
        (o: { id: string }) => o.id,
      ),
    ).not.toContain(order.id);

    // nunca chega ao entregador: nem na fila, nem aceitando pelo id
    expect(
      (await t.call('GET', '/deliveries/queue', courier())).body.map(
        (o: { id: string }) => o.id,
      ),
    ).not.toContain(order.id);
    const accept = await t.call(
      'POST',
      `/deliveries/${order.id}/accept`,
      courier(),
    );
    expect(accept.status).toBe(409);
    expect(accept.body.message).toMatch(/retirada/);

    // o e-mail de "pronto" é o que chama o cliente à loja; não existe "saiu para entrega"
    const mails = await t.db.query(
      `SELECT subject, body FROM email_outbox WHERE recipient = 'cliente@demo.com' AND subject LIKE '%#${order.number} %' ORDER BY id`,
    );
    const ready = mails.find((m: { subject: string }) =>
      /pronto para retirada/.test(m.subject),
    );
    expect(ready.body).toContain('Avenida Brasil, 1000');
    expect(ready.body).toContain('Retire no balcão');
    expect(
      mails.some((m: { subject: string }) =>
        /saiu para entrega/.test(m.subject),
      ),
    ).toBe(false);

    // a cozinha entrega ao cliente no balcão
    const handed = await t.call(
      'POST',
      `/kitchen/orders/${order.id}/handover`,
      kitchen(),
    );
    expect(handed.status).toBe(200);
    expect(handed.body.status).toBe('ENTREGUE');
    expect(
      (await t.call('POST', `/kitchen/orders/${order.id}/handover`, kitchen()))
        .status,
    ).toBe(409);
    expect(
      (await t.call('GET', `/orders/${order.id}`, client())).body,
    ).toMatchObject({
      status: 'ENTREGUE',
      fulfillment: 'RETIRADA',
    });
    expect(
      (await t.call('GET', '/kitchen/orders/history', kitchen())).body.map(
        (o: { id: string }) => o.id,
      ),
    ).toContain(order.id);
    const final = await t.db.query(
      `SELECT subject FROM email_outbox WHERE recipient = 'cliente@demo.com' AND subject LIKE '%#${order.number} %' ORDER BY id DESC LIMIT 1`,
    );
    expect(final[0].subject).toMatch(/retirado/);
    // sem entregador, não há o que avaliar dele
    expect(
      (
        await t.call('POST', `/orders/${order.id}/reviews`, {
          ...client(),
          body: { target: 'COURIER', rating: 5 },
        })
      ).status,
    ).toBe(409);

    // pedido de ENTREGA não pode ser "entregue ao cliente" pela cozinha: continua com o entregador
    const delivery = await create([burger(1)]);
    await pay(delivery.id);
    await t.call('POST', `/kitchen/orders/${delivery.id}/start`, kitchen());
    await t.call('POST', `/kitchen/orders/${delivery.id}/ready`, kitchen());
    const wrong = await t.call(
      'POST',
      `/kitchen/orders/${delivery.id}/handover`,
      kitchen(),
    );
    expect(wrong.status).toBe(409);
    expect(wrong.body.message).toMatch(/é de entrega/);
    expect(
      (await t.call('POST', `/deliveries/${delivery.id}/accept`, courier()))
        .status,
    ).toBe(200);
    expect(
      (await t.call('POST', `/deliveries/${delivery.id}/deliver`, courier()))
        .status,
    ).toBe(200);
  });

  it('o admin edita o endereço de retirada e o checkout enxerga na hora', async () => {
    const current = (await t.call('GET', '/admin/delivery', admin())).body;
    expect(current.pickup).toMatchObject({
      street: 'Avenida Brasil',
      number: '1000',
    });
    const save = (pickup?: object) =>
      t.call('PUT', '/admin/delivery', {
        ...admin(),
        body: { ...current, ...(pickup ? { pickup } : { pickup: undefined }) },
      });

    const changed = {
      ...current.pickup,
      street: 'Rua Nova',
      number: '50',
      instructions: 'Toque a campainha',
    };
    expect((await save(changed)).status).toBe(200);
    expect((await t.call('GET', '/store/status')).body.pickup).toMatchObject({
      street: 'Rua Nova',
      number: '50',
      instructions: 'Toque a campainha',
    });

    // endereço incompleto ou CEP inválido: recusado, e nada muda
    expect((await save({ ...changed, street: ' ' })).status).toBe(422);
    expect((await save({ ...changed, cep: '123' })).status).toBe(422);
    // quem não envia o endereço de retirada mantém o atual
    expect((await save()).status).toBe(200);
    expect((await t.call('GET', '/store/status')).body.pickup.street).toBe(
      'Rua Nova',
    );

    // pedidos novos gravam o endereço atual da loja
    const order = (
      await t.call('POST', '/orders', {
        ...client(),
        body: { fulfillment: 'RETIRADA', lines: [burger(1)] },
      })
    ).body;
    expect(order.address).toMatchObject({ street: 'Rua Nova', number: '50' });
    await t.call('POST', `/admin/orders/${order.id}/cancel`, admin());

    expect((await save(current.pickup)).status).toBe(200); // restaura para os demais testes
  });

  it('exclusão de conta é bloqueada com pedido ativo e depois anonimiza', async () => {
    const open = (await t.call('GET', '/orders', client())).body.filter(
      (o: { status: string }) => !['ENTREGUE', 'CANCELADO'].includes(o.status),
    );
    expect(open.length).toBeGreaterThan(0);
    expect((await t.call('DELETE', '/me', client())).status).toBe(409);
    for (const o of open)
      await t.call('POST', `/admin/orders/${o.id}/cancel`, admin());
    expect((await t.call('DELETE', '/me', client())).status).toBe(204);
    expect((await t.call('GET', '/me', client())).status).toBe(401);

    const orders = (await t.call('GET', '/admin/orders', admin())).body;
    expect(
      orders.every(
        (o: { customerName: string }) => o.customerName === 'Cliente removido',
      ),
    ).toBe(true);
    const dump =
      JSON.stringify(await t.db.query(`SELECT * FROM users WHERE id = 'u1'`)) +
      JSON.stringify(await t.db.query(`SELECT address FROM orders`)) +
      JSON.stringify(
        await t.db.query(
          `SELECT * FROM email_outbox WHERE recipient = 'cliente@demo.com'`,
        ),
      );
    expect(dump).not.toMatch(/cliente@demo|Rua das Flores|90000-0001/);
  });
});
