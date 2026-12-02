import dataSource from './data-source.js';
import { completeMenu, seed } from './seed.js';

// pnpm seed            → migra e popula se o banco estiver vazio
// pnpm seed --reset    → APAGA tudo e popula de novo
// pnpm seed --menu     → só acrescenta ao cardápio o que falta (categorias e itens), sem apagar nada
const reset = process.argv.includes('--reset');
const menu = process.argv.includes('--menu');
await dataSource.initialize();
await dataSource.runMigrations();
if (menu) {
  const added = await completeMenu(dataSource);
  console.log(
    `Cardápio completado: ${added.categories} categoria(s) e ${added.items} item(ns) novos.`,
  );
  await dataSource.destroy();
  process.exit(0);
}
const done = await seed(dataSource, { reset });
console.log(
  done
    ? 'Dados de demonstração criados.'
    : 'O banco já tem dados; nada foi alterado (use --reset para recriar).',
);
await dataSource.destroy();
