import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';

// Banco SÓ de testes: é apagado a cada execução.
const url =
  process.env.TEST_DATABASE_URL ??
  'postgres://delivery@127.0.0.1:5433/delivery_test';
if (!new URL(url).pathname.endsWith('_test'))
  throw new Error(
    'TEST_DATABASE_URL precisa apontar para um banco terminado em "_test".',
  );

Object.assign(process.env, {
  DATABASE_URL: url,
  JWT_ACCESS_SECRET: 'segredo-apenas-de-teste',
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL: '7d',
  DEMO_EXPOSE_CONFIRM_CODE: 'true',
  SMTP_HOST: '', // os testes não enviam e-mail
  SMTP_USER: '',
  SMTP_PASS: '',
});

export interface Reply<T = any> {
  status: number;
  body: T;
  cookie?: string;
}

export async function startApp() {
  const { databaseOptions } = await import('../../src/database/options.js');
  const { seed } = await import('../../src/database/seed.js');
  const setup = new DataSource(databaseOptions(url));
  await setup.initialize();
  await setup.dropDatabase();
  await setup.runMigrations();
  await seed(setup, { reset: true });
  await setup.destroy();

  const { AppModule } = await import('../../src/app.module.js');
  const { configureApp } = await import('../../src/app.setup.js');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app: INestApplication = moduleRef.createNestApplication({
    logger: ['error'],
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;

  async function call<T = any>(
    method: string,
    path: string,
    options: { token?: string; body?: unknown; cookie?: string } = {},
  ): Promise<Reply<T>> {
    const aborter = new AbortController();
    const response = await fetch(base + path, {
      method,
      signal: aborter.signal,
      headers: {
        ...(options.body !== undefined && {
          'content-type': 'application/json',
        }),
        ...(options.token && { authorization: `Bearer ${options.token}` }),
        ...(options.cookie && { cookie: options.cookie }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const cookie = response.headers.get('set-cookie')?.split(';')[0];
    // SSE não termina: basta o status.
    if (response.headers.get('content-type')?.startsWith('text/event-stream')) {
      aborter.abort();
      return { status: response.status, body: null as T, cookie };
    }
    const text = await response.text();
    return {
      status: response.status,
      body: (text ? JSON.parse(text) : null) as T,
      cookie,
    };
  }

  const login = async (email: string, password = '123456') => {
    const reply = await call('POST', '/auth/login', {
      body: { email, password },
    });
    if (reply.status !== 200)
      throw new Error(`login ${email}: ${reply.status}`);
    return reply.body.accessToken as string;
  };

  const tokens = {
    CLIENTE: await login('cliente@demo.com'),
    COZINHEIRO: await login('cozinha@demo.com'),
    ENTREGADOR: await login('entregador@demo.com'),
    ADMIN: await login('admin@demo.com'),
  };

  return { app, base, call, login, tokens, db: app.get(DataSource) };
}
export type TestApp = Awaited<ReturnType<typeof startApp>>;
