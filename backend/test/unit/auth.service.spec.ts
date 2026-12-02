import bcrypt from 'bcrypt';
import { MoreThan } from 'typeorm';
import { RefreshToken } from '../../src/models/index.js';
import {
  AuthService,
  REFRESH_GRACE_MS,
  codeHash,
  revokeSessions,
} from '../../src/services/auth.service.js';
import { fakeDb, user } from './fixtures.js';

describe('AuthService.login', () => {
  const passwordHash = bcrypt.hashSync('123456', 4);
  const serviceFor = (found: object | null) => {
    const manager = {
      findOneBy: vi.fn().mockResolvedValue(found),
      update: vi.fn(),
      insert: vi.fn(),
    };
    const jwt = { signAsync: vi.fn().mockResolvedValue('token-jwt') };
    return new AuthService(
      fakeDb(manager),
      jwt as never,
      { get: () => undefined } as never,
      {} as never,
    );
  };
  const login = (found: object | null, password = '123456') =>
    serviceFor(found).login({ email: 'cliente@demo.com', password });

  it('devolve a sessão sem expor o hash da senha', async () => {
    const session = await login(user({ passwordHash }));
    expect(session.accessToken).toBe('token-jwt');
    expect(session.refreshToken).toBeTruthy();
    expect(session.user).not.toHaveProperty('passwordHash');
  });
  it('usa a mesma mensagem para e-mail inexistente e senha errada', async () => {
    await expect(login(null)).rejects.toThrow('E-mail ou senha inválidos.');
    await expect(login(user({ passwordHash }), 'errada')).rejects.toThrow(
      'E-mail ou senha inválidos.',
    );
  });
  it('recusa e-mail não confirmado', async () => {
    await expect(
      login(user({ passwordHash, emailVerified: false })),
    ).rejects.toThrow('EMAIL_NAO_CONFIRMADO');
  });
  it('recusa conta desativada', async () => {
    await expect(login(user({ passwordHash, active: false }))).rejects.toThrow(
      /Conta desativada/,
    );
  });
});

describe('AuthService.confirmEmail', () => {
  const serviceWith = (storedHash: string | undefined) => {
    const query = {
      update: () => query,
      set: () => query,
      where: () => query,
      returning: () => query,
      execute: async () => ({
        raw: storedHash ? [{ tokenHash: storedHash }] : [],
      }),
    };
    const m = {
      findOneBy: async () => user({ emailVerified: false }),
      createQueryBuilder: () => query,
      update: vi.fn(),
    };
    return {
      m,
      service: new AuthService(
        fakeDb(m),
        {} as never,
        { get: () => undefined } as never,
        {} as never,
      ),
    };
  };

  it('código certo confirma a conta', async () => {
    const { service, m } = serviceWith(codeHash('u1', '123456'));
    await expect(
      service.confirmEmail('cliente@demo.com', '123456'),
    ).resolves.toEqual({ message: 'E-mail confirmado.' });
    expect(m.update).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'u1' },
      { emailVerified: true },
    );
  });

  it('código errado, vencido ou esgotado é recusado sem confirmar', async () => {
    for (const stored of [codeHash('u1', '123456'), undefined]) {
      const { service, m } = serviceWith(stored);
      await expect(
        service.confirmEmail('cliente@demo.com', '000000'),
      ).rejects.toThrow('Código inválido ou expirado.');
      expect(m.update).not.toHaveBeenCalled();
    }
  });
});

// Recarga rápida: o navegador abandona a página depois de o servidor girar o refresh token e o cookie novo
// nunca chega. O token recém-usado vale por uma janela curta, mas logout e troca de senha revogam de verdade.
describe('AuthService.refresh: janela de tolerância', () => {
  const setup = () => {
    const calls: { set: object[]; where: [string, Record<string, unknown>][] } =
      { set: [], where: [] };
    const query = {
      update: () => query,
      set: (v: object) => (calls.set.push(v), query),
      where: (sql: string, params: Record<string, unknown>) => (
        calls.where.push([sql, params]),
        query
      ),
      returning: () => query,
      execute: async () => ({ raw: [{ userId: 'u1' }] }),
    };
    const manager = {
      createQueryBuilder: () => query,
      findOneBy: vi.fn().mockResolvedValue(user()),
      insert: vi.fn(),
      update: vi.fn(),
    };
    const jwt = { signAsync: vi.fn().mockResolvedValue('jwt') };
    const service = new AuthService(
      fakeDb(manager),
      jwt as never,
      { get: () => undefined } as never,
      {} as never,
    );
    return { service, calls, manager };
  };

  it('aceita o token usado há até 10 s e consulta o instante do primeiro uso, sem deslizar a janela', async () => {
    const { service, calls } = setup();
    await service.refresh('token');
    const [sql, params] = calls.where[0];
    expect(sql).toContain('("usedAt" IS NULL OR "usedAt" > :graceFrom)');
    expect(sql).toContain('"expiresAt" > :now');
    expect(REFRESH_GRACE_MS).toBe(10_000);
    expect(
      (params.now as Date).getTime() - (params.graceFrom as Date).getTime(),
    ).toBe(REFRESH_GRACE_MS);
    // COALESCE: repetir o token não renova o instante do primeiro uso
    expect(String((calls.set[0] as { usedAt: () => string }).usedAt())).toBe(
      'COALESCE("usedAt", :now)',
    );
  });

  it('o logout expira o token na hora, para a janela não ressuscitar a sessão', async () => {
    const { service, manager } = setup();
    await service.logout('token');
    const [entity, where, changes] = manager.update.mock.calls[0];
    expect(entity).toBe(RefreshToken);
    expect(where).toMatchObject({ tokenHash: expect.any(String) });
    expect(changes.expiresAt).toBe(changes.usedAt);
    expect(changes.expiresAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('logout sem cookie não faz nada', async () => {
    const { service, manager } = setup();
    await service.logout(undefined);
    expect(manager.update).not.toHaveBeenCalled();
  });
});

describe('revokeSessions', () => {
  it('expira todos os refresh tokens ainda válidos do usuário, inclusive os usados há pouco', async () => {
    const update = vi.fn();
    await revokeSessions({ update } as never, 'u1');
    const [entity, where, changes] = update.mock.calls[0];
    expect(entity).toBe(RefreshToken);
    // sem filtrar por "não usado": um token girado há 2 s ainda estaria dentro da janela de tolerância
    expect(where).toEqual({
      userId: 'u1',
      expiresAt: MoreThan(expect.any(Date)),
    });
    expect(Object.keys(where)).not.toContain('usedAt');
    expect(changes.expiresAt).toBe(changes.usedAt);
  });
});
