import { createHash, randomBytes, randomUUID } from 'node:crypto';

// Fuso fixo da loja (PRD RF2).
export const TZ = 'America/Sao_Paulo';

// Data AAAA-MM-DD no fuso da loja (e não no da máquina).
export const localDate = (date: Date, tz = TZ) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

export const newId = () => randomUUID();
export const shortId = (prefix: string) =>
  `${prefix}${randomUUID().slice(0, 8)}`;

// Tokens opacos (refresh, confirmação, recuperação): só o hash vai para o banco.
export const newToken = () => randomBytes(32).toString('base64url');
export const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

// "15m", "7d" → milissegundos.
export function durationMs(text: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(text.trim());
  if (!match)
    throw new Error(`Duração inválida: "${text}" (use 30s, 15m, 12h ou 7d).`);
  const unit = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[
    match[2] as 's' | 'm' | 'h' | 'd'
  ];
  return Number(match[1]) * unit;
}
