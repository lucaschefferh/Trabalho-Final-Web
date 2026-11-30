import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { DatabaseErrorFilter } from './filters/database-error.filter.js';

// Byte nulo (%00) na URL derrubava o Postgres ("invalid byte sequence") e virava HTTP 500.
// Nenhum id ou parâmetro legítimo contém isso; recusa cedo com 400.
export function rejectNullBytes(
  req: { url?: string },
  res: { status(code: number): { json(body: unknown): unknown } },
  next: () => void,
) {
  if (/%00|\0/i.test(req.url ?? '')) {
    res.status(400).json({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Requisição inválida.',
    });
    return;
  }
  next();
}

// Configuração compartilhada entre o servidor e os testes e2e.
export function configureApp(app: INestApplication) {
  app.use(rejectNullBytes);
  app.use(cookieParser());
  app.enableCors({
    origin: process.env.APP_URL ?? 'http://localhost:5173',
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      errorHttpStatusCode: 422, // contrato: validação e regra de negócio
    }),
  );
  app.useGlobalFilters(
    new DatabaseErrorFilter(app.get(HttpAdapterHost).httpAdapter),
  );
  app.enableShutdownHooks();
}
