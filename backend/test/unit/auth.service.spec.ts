import bcrypt from 'bcrypt';
import { AuthService, codeHash } from '../../src/services/auth.service.js';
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
