import type { MigrationInterface } from 'typeorm';
import { Init1795885107371 } from './1795885107371-init.js';
import { EmailHtml1795886904908 } from './1795886904908-email-html.js';
import { ConfirmCode1795888743751 } from './1795888743751-confirm-code.js';
import { Pickup1795890000000 } from './1795890000000-pickup.js';

// Lista explícita (globs não funcionam bem com ESM).
export const MIGRATIONS: (new () => MigrationInterface)[] = [
  Init1795885107371,
  EmailHtml1795886904908,
  ConfirmCode1795888743751,
  Pickup1795890000000,
];
