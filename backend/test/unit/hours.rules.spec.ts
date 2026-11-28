import type { OpeningHourView } from '../../src/types/contract.js';
import {
  isOpenAt,
  nextOpeningText,
  validateHours,
} from '../../src/rules/hours.rules.js';

// Datas em UTC; o fuso da loja (America/Sao_Paulo, UTC-3 o ano todo desde 2019) é aplicado pela função.
const at = (iso: string) => new Date(iso);
const week = (
  f: (day: number) => Partial<OpeningHourView>,
): OpeningHourView[] =>
  Array.from({ length: 7 }, (_, day) => ({
    day,
    closed: false,
    open: '10:00',
    close: '22:00',
    ...f(day),
  }));

describe('horário de funcionamento (contrato para o back-end)', () => {
  const normal = week(() => ({}));
  it('aberto dentro da janela e fechado fora, no fuso da loja', () => {
    expect(isOpenAt(normal, at('2026-11-26T13:00:00Z'))).toBe(true); // 10:00 em SP
    expect(isOpenAt(normal, at('2026-11-26T12:59:00Z'))).toBe(false); // 09:59 em SP
    expect(isOpenAt(normal, at('2026-11-27T00:59:00Z'))).toBe(true); // 21:59 em SP
    expect(isOpenAt(normal, at('2026-11-27T01:00:00Z'))).toBe(false); // 22:00 em SP: já fechou
  });
  it('usa o fuso da loja e não o da máquina (23:30 UTC ainda é 20:30 em SP)', () => {
    expect(isOpenAt(normal, at('2026-11-26T23:30:00Z'))).toBe(true);
  });
  it('dia marcado como fechado', () => {
    const h = week((d) => (d === 4 ? { closed: true } : {})); // quinta
    expect(isOpenAt(h, at('2026-11-26T15:00:00Z'))).toBe(false); // 26/11/2026 é quinta
    expect(isOpenAt(h, at('2026-11-27T15:00:00Z'))).toBe(true);
  });
  it('expediente que vira a meia-noite (18:00–01:00)', () => {
    const h = week(() => ({ open: '18:00', close: '01:00' }));
    expect(isOpenAt(h, at('2026-11-27T02:00:00Z'))).toBe(true); // 23:00 de quinta
    expect(isOpenAt(h, at('2026-11-27T03:30:00Z'))).toBe(true); // 00:30 de sexta, ainda o turno de quinta
    expect(isOpenAt(h, at('2026-11-27T04:30:00Z'))).toBe(false); // 01:30
    expect(isOpenAt(h, at('2026-11-26T20:00:00Z'))).toBe(false); // 17:00, antes de abrir
  });
  it('a sobra da madrugada só vale se o dia anterior estava aberto', () => {
    const h = week((d) => ({ open: '18:00', close: '01:00', closed: d === 4 })); // quinta fechada
    expect(isOpenAt(h, at('2026-11-27T03:30:00Z'))).toBe(false); // 00:30 de sexta
  });
  it('mensagem de próxima abertura', () => {
    expect(nextOpeningText(normal, at('2026-11-26T11:00:00Z'))).toBe(
      'Abrimos hoje às 10:00',
    ); // 08:00 em SP
    expect(nextOpeningText(normal, at('2026-11-27T02:00:00Z'))).toBe(
      'Abrimos amanhã às 10:00',
    ); // 23:00 em SP
  });
  it('valida entrada do admin', () => {
    expect(validateHours(normal)).toBeNull();
    expect(validateHours(week(() => ({ open: '25:00' })))).toMatch(/inválido/);
    expect(
      validateHours(week(() => ({ open: '10:00', close: '10:00' }))),
    ).toMatch(/iguais/);
    expect(validateHours(normal.slice(0, 5))).toMatch(/7 dias/);
  });
});
