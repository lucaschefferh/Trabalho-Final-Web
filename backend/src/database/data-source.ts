import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { databaseOptions } from './options.js';

// Para scripts e para a CLI do TypeORM (o app usa o TypeOrmModule). Variáveis já definidas têm prioridade.
for (const file of ['.env', '../.env'])
  if (existsSync(file)) process.loadEnvFile(file);

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL (veja .env.example).');

export default new DataSource(databaseOptions(url));
