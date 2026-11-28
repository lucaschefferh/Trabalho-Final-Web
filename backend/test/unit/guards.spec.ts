import { Reflector } from '@nestjs/core';
import {
  AnyRole,
  Public,
  Roles,
} from '../../src/decorators/auth.decorators.js';
import { JwtAuthGuard } from '../../src/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../src/guards/roles.guard.js';
import { fakeDb, user } from './fixtures.js';

class Rotas {
  @Public() publica() {}
  @Roles('ADMIN') soAdmin() {}
  @AnyRole() logado() {}
  semRegra() {}
}
const context = (route: keyof Rotas, request: object) =>
  ({
    getHandler: () => Rotas.prototype[route],
    getClass: () => Rotas,
    switchToHttp: () => ({ getRequest: () => request }),
  }) as never;

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('libera rota pública sem usuário', () => {
    expect(guard.canActivate(context('publica', {}))).toBe(true);
  });
  it('libera o papel declarado', () => {
    expect(
      guard.canActivate(context('soAdmin', { user: user({ role: 'ADMIN' }) })),
    ).toBe(true);
    expect(
      guard.canActivate(
        context('logado', { user: user({ role: 'ENTREGADOR' }) }),
      ),
    ).toBe(true);
  });
  it('bloqueia outro papel com 403', () => {
    expect(() =>
      guard.canActivate(context('soAdmin', { user: user() })),
    ).toThrow('Sem permissão.');
  });
  it('rota sem regra é fechada até para o admin', () => {
    expect(() =>
      guard.canActivate(context('semRegra', { user: user({ role: 'ADMIN' }) })),
    ).toThrow('Sem permissão.');
  });
});

describe('JwtAuthGuard', () => {
  const jwt = {
    verifyAsync: vi.fn().mockResolvedValue({ sub: 'u1', exp: 2_000_000_000 }),
  };
  const guardFor = (found: object | null) =>
    new JwtAuthGuard(
      new Reflector(),
      jwt as never,
      fakeDb({}, { findOneBy: async () => found }),
    );
  const request = (headers: object = { authorization: 'Bearer abc' }) => ({
    headers,
    query: {} as object,
  });

  it('anexa o usuário do banco à requisição', async () => {
    const req = request() as { user?: object };
    await expect(
      guardFor(user()).canActivate(context('logado', req)),
    ).resolves.toBe(true);
    expect(req.user).toMatchObject({ id: 'u1' });
  });
  it('responde 401 sem token', async () => {
    await expect(
      guardFor(user()).canActivate(context('logado', request({}))),
    ).rejects.toThrow('Não autenticado.');
  });
  it('responde 401 para usuário desativado ou excluído', async () => {
    for (const found of [
      null,
      user({ active: false }),
      user({ deletedAt: new Date() }),
    ])
      await expect(
        guardFor(found).canActivate(context('logado', request())),
      ).rejects.toThrow('Não autenticado.');
  });
  it('ignora ?access_token= em rota que não é de eventos', async () => {
    const req = { headers: {}, query: { access_token: 'abc' } };
    await expect(
      guardFor(user()).canActivate(context('logado', req)),
    ).rejects.toThrow('Não autenticado.');
  });
});
