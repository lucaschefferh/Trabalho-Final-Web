import type { OpeningHourView } from '../types/contract.js';
import { TZ } from '../utils/helpers.js';

// Horário de funcionamento (RF2). Contrato: frontend/mocks/hours.spec.ts.
export const DAY_NAMES = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const WEEKDAY: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

// Dia da semana e minutos desde 00:00 NO FUSO da loja (não o do servidor).
export function localParts(date: Date, tz = TZ) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return {
    day: WEEKDAY[get('weekday')],
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

export function isOpenAt(
  hours: OpeningHourView[],
  date: Date,
  tz = TZ,
): boolean {
  const { day, minutes } = localParts(date, tz);
  const today = hours.find((h) => h.day === day);
  const yesterday = hours.find((h) => h.day === (day + 6) % 7);

  if (today && !today.closed) {
    const [o, c] = [toMin(today.open), toMin(today.close)];
    if (c > o ? minutes >= o && minutes < c : minutes >= o) return true;
  }
  // Sobra do turno de ontem que passou da meia-noite
  if (yesterday && !yesterday.closed) {
    const [o, c] = [toMin(yesterday.open), toMin(yesterday.close)];
    if (c <= o && minutes < c) return true;
  }
  return false;
}

export function nextOpeningText(
  hours: OpeningHourView[],
  date: Date,
  tz = TZ,
): string | null {
  const { day, minutes } = localParts(date, tz);
  for (let i = 0; i < 8; i++) {
    const h = hours.find((x) => x.day === (day + i) % 7);
    if (!h || h.closed) continue;
    if (i === 0 && toMin(h.open) <= minutes) continue; // hoje já passou do horário de abrir
    const when =
      i === 0 ? 'hoje' : i === 1 ? 'amanhã' : DAY_NAMES[h.day].toLowerCase();
    return `Abrimos ${when} às ${h.open}`;
  }
  return null;
}

export function validateHours(hours: OpeningHourView[]): string | null {
  if (hours.length !== 7 || new Set(hours.map((h) => h.day)).size !== 7)
    return 'Informe os 7 dias da semana.';
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const h of hours) {
    if (!DAY_NAMES[h.day]) return 'Dia da semana inválido.';
    if (h.closed) continue;
    if (!time.test(h.open) || !time.test(h.close))
      return `${DAY_NAMES[h.day]}: horário inválido.`;
    if (h.open === h.close)
      return `${DAY_NAMES[h.day]}: abertura e fechamento não podem ser iguais.`;
  }
  return null;
}
