import bcrypt from 'bcrypt';
import { MeService } from '../../src/services/me.service.js';
import type { NotificationsService } from '../../src/services/notifications.service.js';
import { fakeDb, order, user } from './fixtures.js';

const notifications = () =>
  ({ passwordChanged: vi.fn() }) as unknown as NotificationsService &
    Record<'passwordChanged', ReturnType<typeof vi.fn>>;

describe('MeService.deleteAccount', () => {
  const managerWith = (hasActiveOrder: boolean) => ({
    findOne: vi.fn().mockResolvedValue(user()),
    existsBy: vi.fn().mockResolvedValue(hasActiveOrder),
    findBy: vi.fn().mockResolvedValue([order({ status: 'ENTREGUE' })]),
    update: vi.fn(),
    delete: vi.fn(),
  });

  it('bloqueia a exclusão com pedido ativo e não altera nada', async () => {
    const m = managerWith(true);
    await expect(
      new MeService(fakeDb(m), notifications()).deleteAccount('u1'),
    ).rejects.toThrow(/pedido em andamento/);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.delete).not.toHaveBeenCalled();
  });

  it('anonimiza o usuário e os pedidos antigos', async () => {
    const m = managerWith(false);
    await new MeService(fakeDb(m), notifications()).deleteAccount('u1');
    const writes = JSON.stringify(m.update.mock.calls.map((c) => c[2]));
    expect(writes).toContain('Cliente removido');
    expect(writes).toContain('@anonimo.invalid');
    expect(writes).not.toContain('Rua das Flores');
  });
});

describe('MeService - perfil e endereços', () => {
  const repoDb = (repo: object) =>
    ({ getRepository: () => repo }) as unknown as ConstructorParameters<
      typeof MeService
    >[0];

  it('atualiza só os campos enviados e devolve a visão sem o hash', async () => {
    const repo = {
      update: vi.fn(),
      findOneBy: vi.fn().mockResolvedValue(user()),
    };
    const view = await new MeService(
      repoDb(repo),
      notifications(),
    ).updateProfile('u1', {
      name: '  Maria Silva ',
    });
    expect(repo.update.mock.calls[0][1]).toEqual({ name: 'Maria Silva' });
    expect(view).not.toHaveProperty('passwordHash');
  });

  it('não altera endereço de outro usuário', async () => {
    const repo = { findOneBy: vi.fn().mockResolvedValue(null), save: vi.fn() };
    await expect(
      new MeService(repoDb(repo), notifications()).updateAddress('u1', 'a1', {
        cep: '85892-000',
        neighborhood: 'Centro',
        street: 'Rua A',
        number: '1',
      }),
    ).rejects.toThrow(/não encontrado/);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id: 'a1', userId: 'u1' });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('retorna 404 ao remover endereço inexistente', async () => {
    const repo = { delete: vi.fn().mockResolvedValue({ affected: 0 }) };
    await expect(
      new MeService(repoDb(repo), notifications()).removeAddress('u1', 'a1'),
    ).rejects.toThrow(/não encontrado/);
  });
});

describe('MeService.changePassword', () => {
  const setup = (hash: string) => {
    const m = {
      findOne: vi.fn().mockResolvedValue(user({ passwordHash: hash })),
      update: vi.fn(),
    };
    const mail = notifications();
    return { m, mail, service: new MeService(fakeDb(m), mail) };
  };
  const hash = bcrypt.hashSync('senha-atual', 4);

  it('troca a senha, derruba as sessões e enfileira o e-mail', async () => {
    const { m, mail, service } = setup(hash);
    await service.changePassword('u1', {
      currentPassword: 'senha-atual',
      newPassword: 'senha-nova',
    });
    const [userWrite, sessionsWrite] = m.update.mock.calls;
    expect(await bcrypt.compare('senha-nova', userWrite[2].passwordHash)).toBe(
      true,
    );
    expect(sessionsWrite[2]).toHaveProperty('usedAt');
    expect(mail.passwordChanged).toHaveBeenCalledTimes(1);
  });

  it('rejeita senha atual incorreta sem alterar nem enviar e-mail', async () => {
    const { m, mail, service } = setup(hash);
    await expect(
      service.changePassword('u1', {
        currentPassword: 'errada',
        newPassword: 'senha-nova',
      }),
    ).rejects.toThrow(/Senha atual incorreta/);
    expect(m.update).not.toHaveBeenCalled();
    expect(mail.passwordChanged).not.toHaveBeenCalled();
  });

  it('rejeita nova senha igual à atual', async () => {
    const { m, service } = setup(hash);
    await expect(
      service.changePassword('u1', {
        currentPassword: 'senha-atual',
        newPassword: 'senha-atual',
      }),
    ).rejects.toThrow(/diferente da atual/);
    expect(m.findOne).not.toHaveBeenCalled();
  });
});
