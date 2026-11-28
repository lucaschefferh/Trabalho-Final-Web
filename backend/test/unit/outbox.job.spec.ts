import { MAX_ATTEMPTS, OutboxJob } from '../../src/jobs/outbox.job.js';
import { fakeDb } from './fixtures.js';

const mail = {
  id: 1,
  recipient: 'a@demo.com',
  subject: 'Oi',
  body: 'texto',
  html: '<p>html</p>',
  attempts: 0,
};

const setup = (env: Record<string, string>, pending = mail) => {
  const repo = { find: vi.fn().mockResolvedValue([pending]), update: vi.fn() };
  const job = new OutboxJob(fakeDb({}, repo), {
    get: (key: string) => env[key],
  } as never);
  return { job, repo };
};
const withTransport = (job: OutboxJob, sendMail: () => Promise<unknown>) => {
  (job as unknown as { transporter: unknown }).transporter = { sendMail };
};

describe('OutboxJob', () => {
  it('sem SMTP configurado só registra como simulado', async () => {
    const { job, repo } = setup({});
    await job.process();
    expect(repo.update).toHaveBeenCalledWith(1, { state: 'SIMULADO' });
  });

  it('envia HTML e texto e marca como enviado', async () => {
    const { job, repo } = setup({ SMTP_HOST: '127.0.0.1' });
    const sendMail = vi.fn().mockResolvedValue({});
    withTransport(job, sendMail);
    await job.process();
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'a@demo.com',
        text: 'texto',
        html: '<p>html</p>',
      }),
    );
    expect(repo.update).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ state: 'ENVIADO' }),
    );
  });

  it('com SMTP remoto não envia para as contas de demonstração', async () => {
    const { job, repo } = setup({ SMTP_HOST: 'smtp.gmail.com' });
    const sendMail = vi.fn();
    withTransport(job, sendMail);
    await job.process();
    expect(sendMail).not.toHaveBeenCalled();
    expect(repo.update).toHaveBeenCalledWith(1, { state: 'SIMULADO' });
  });

  it('com SMTP remoto envia para endereços reais', async () => {
    const { job } = setup(
      { SMTP_HOST: 'smtp.gmail.com' },
      { ...mail, recipient: 'pessoa@exemplo.org' },
    );
    const sendMail = vi.fn().mockResolvedValue({});
    withTransport(job, sendMail);
    await job.process();
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('em falha agenda nova tentativa e desiste na quinta', async () => {
    for (const [attempts, state] of [
      [0, 'PENDENTE'],
      [MAX_ATTEMPTS - 1, 'FALHOU'],
    ] as const) {
      const { job, repo } = setup(
        { SMTP_HOST: '127.0.0.1' },
        { ...mail, attempts },
      );
      withTransport(job, () =>
        Promise.reject(Object.assign(new Error('x'), { code: 'ECONNREFUSED' })),
      );
      await job.process();
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          state,
          attempts: attempts + 1,
          lastError: 'ECONNREFUSED',
        }),
      );
    }
  });
});
