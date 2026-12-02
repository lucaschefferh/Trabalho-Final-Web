import { z } from 'zod'

// Um schema por formulário (aula RHF + Zod). O back-end revalida tudo (class-validator).
export const addressSchema = z.object({
  cep: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP inválido (ex.: 85000-000)'),
  neighborhood: z.string().min(1, 'Selecione o bairro'),
  street: z.string().min(3, 'Informe a rua'),
  number: z.string().min(1, 'Informe o número'),
})

export const addressEditSchema = addressSchema.extend({ complement: z.string().max(100).optional() })
export type AddressEditForm = z.infer<typeof addressEditSchema>

export const loginSchema = z.object({
  email: z.email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha'),
})

export const registerSchema = z.object({
  name: z.string().min(3, 'Informe seu nome completo'),
  email: z.email('E-mail inválido'),
  phone: z.string().regex(/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/, 'Telefone inválido (ex.: (45) 90000-0000)'),
  password: z.string().min(6, 'Mínimo de 6 caracteres'),
  consent: z.boolean().refine((v) => v, 'É necessário aceitar para continuar'),
  address: addressSchema,
})

// E-mail não entra: é o login e não pode ser trocado.
export const profileSchema = registerSchema.pick({ name: true, phone: true })
export type ProfileForm = z.infer<typeof profileSchema>

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual'),
  newPassword: z.string().min(6, 'Mínimo de 6 caracteres').max(72, 'Máximo de 72 caracteres'),
  confirmPassword: z.string(),
}).refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'As senhas não conferem' })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ['newPassword'], message: 'A nova senha precisa ser diferente da atual' })
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>

export const confirmSchema = z.object({
  email: z.email('E-mail inválido'),
  code: z.string().regex(/^\d{6}$/, 'Digite os 6 números do código'),
})
export type ConfirmForm = z.infer<typeof confirmSchema>

export const forgotSchema = z.object({ email: z.email('E-mail inválido') })
export const resetSchema = z.object({ password: z.string().min(6, 'Mínimo de 6 caracteres') })

export type LoginForm = z.infer<typeof loginSchema>
export type RegisterForm = z.infer<typeof registerSchema>
export type AddressForm = z.infer<typeof addressSchema>
