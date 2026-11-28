import dataSource from './data-source.js';
import { EmailOutbox } from '../models/index.js';

// Demonstração sem SMTP: mostra os últimos e-mails (com os links de confirmação e recuperação).
await dataSource.initialize();
const mails = await dataSource
  .getRepository(EmailOutbox)
  .find({ order: { id: 'DESC' }, take: 5 });
for (const m of mails.reverse())
  console.log(`\n[${m.state}] ${m.subject}\npara: ${m.recipient}\n${m.body}`);
if (!mails.length) console.log('Nenhum e-mail no outbox.');
await dataSource.destroy();
