import dataSource from './data-source.js';
import { seed } from './seed.js';

// pnpm seed            → migra e popula se o banco estiver vazio
// pnpm seed --reset    → APAGA tudo e popula de novo
const reset = process.argv.includes('--reset');
await dataSource.initialize();
await dataSource.runMigrations();
const done = await seed(dataSource, { reset });
console.log(
  done
    ? 'Dados de demonstração criados.'
    : 'O banco já tem dados; nada foi alterado (use --reset para recriar).',
);
await dataSource.destroy();
