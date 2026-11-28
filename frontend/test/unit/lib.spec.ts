import { describe, expect, it } from 'vitest'
import { brl, toCents, toReais } from '@/lib/money'
import { minutesSince, timeAgo } from '@/lib/useNow'

describe('dinheiro', () => {
  it('converte reais em centavos inteiros', () => {
    expect(toCents(19.99)).toBe(1999)
    expect(toCents(0.1 + 0.2)).toBe(30)
    expect(toReais(1250)).toBe(12.5)
  })
  it('formata em real brasileiro', () => {
    expect(brl(123456)).toMatch(/^R\$\s1\.234,56$/)
  })
})

describe('tempo decorrido', () => {
  const now = Date.parse('2026-11-28T12:00:00Z')
  it('descreve há quanto tempo', () => {
    expect(timeAgo('2026-11-28T11:59:30Z', now)).toBe('agora')
    expect(timeAgo('2026-11-28T11:55:00Z', now)).toBe('há 5 min')
    expect(timeAgo('2026-11-28T10:55:00Z', now)).toBe('há 1 h 05')
  })
  it('nunca é negativo', () => {
    expect(minutesSince('2026-11-28T12:05:00Z', now)).toBe(0)
  })
})
