import { describe, expect, it } from 'vitest'
import { couponSchema, staffSchema } from '@/schemas/admin'
import { confirmSchema, loginSchema, registerSchema } from '@/schemas/auth'
import { reviewSchema } from '@/schemas/review'

const register = {
  name: 'Maria Silva', email: 'maria@demo.com', phone: '(45) 90000-0000', password: '123456', consent: true,
  address: { cep: '85000-000', neighborhood: 'Centro', street: 'Rua das Flores', number: '1' },
}

describe('schemas dos formulários', () => {
  it('login exige e-mail válido', () => {
    expect(loginSchema.safeParse({ email: 'a@demo.com', password: 'x' }).success).toBe(true)
    expect(loginSchema.safeParse({ email: 'a', password: 'x' }).success).toBe(false)
  })
  it('cadastro exige consentimento, CEP e telefone válidos', () => {
    expect(registerSchema.safeParse(register).success).toBe(true)
    expect(registerSchema.safeParse({ ...register, consent: false }).success).toBe(false)
    expect(registerSchema.safeParse({ ...register, phone: '123' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...register, address: { ...register.address, cep: '1' } }).success).toBe(false)
  })
  it('código de confirmação tem exatamente 6 números', () => {
    expect(confirmSchema.safeParse({ email: 'a@demo.com', code: '012345' }).success).toBe(true)
    for (const code of ['12345', '1234567', 'abcdef']) expect(confirmSchema.safeParse({ email: 'a@demo.com', code }).success).toBe(false)
  })
  it('cupom percentual não passa de 100', () => {
    const coupon = { code: 'PROMO', kind: 'PERCENT', value: 10, minOrder: 0, freeShipping: false, startsAt: '2026-01-01', expiresAt: '2026-12-31', maxUses: 1, maxUsesPerCustomer: 1, active: true }
    expect(couponSchema.safeParse(coupon).success).toBe(true)
    expect(couponSchema.safeParse({ ...coupon, value: 101 }).success).toBe(false)
  })
  it('equipe não cria cliente', () => {
    expect(staffSchema.safeParse({ name: 'Ana Lima', email: 'ana@demo.com', password: '123456', role: 'CLIENTE' }).success).toBe(false)
  })
  it('avaliação vai de 1 a 5', () => {
    expect(reviewSchema.safeParse({ rating: 5, comment: '' }).success).toBe(true)
    expect(reviewSchema.safeParse({ rating: 6, comment: '' }).success).toBe(false)
  })
})
