import { z } from 'zod'

const num = (msg: string) => z.number({ error: msg }) // campo numérico vazio vira NaN: mostramos a mensagem em vez do erro técnico
const price = num('Informe o valor').min(0, 'Não pode ser negativo')

// Item do cardápio (RF2/RF3). Preços em REAIS no formulário; a conversão para centavos é feita ao enviar.
const choice = z.object({ refId: z.string().optional(), name: z.string().trim().min(1, 'Informe o nome'), price })
const group = z.object({
  refId: z.string().optional(),
  name: z.string().trim().min(1, 'Informe o nome do grupo'),
  min: num('Informe o mínimo').int('Use um número inteiro').min(0, 'Mínimo 0'),
  max: num('Informe o máximo').int('Use um número inteiro').min(1, 'Mínimo 1'),
  choices: z.array(choice).min(1, 'Adicione ao menos uma escolha'),
}).refine((g) => g.min <= g.max, { message: 'O mínimo não pode passar do máximo', path: ['min'] })
  .refine((g) => g.max <= g.choices.length, { message: 'O máximo não pode passar do número de escolhas', path: ['max'] })

export const itemSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do item'),
  description: z.string().trim().max(300, 'Máximo de 300 caracteres'),
  categoryId: z.string().min(1, 'Escolha a categoria'),
  price,
  stock: num('Informe o estoque').int('Use um número inteiro').min(0, 'Não pode ser negativo'),
  active: z.boolean(),
  imageUrl: z.string().trim().refine((v) => !v || v.startsWith('/') || /^https?:\/\//.test(v), 'Use uma URL (https://…) ou um caminho como /food/foto.jpg'),
  removable: z.string(), // um ingrediente por linha
  addons: z.array(z.object({ refId: z.string().optional(), name: z.string().trim().min(1, 'Informe o nome'), price })),
  groups: z.array(group),
})
export type ItemForm = z.infer<typeof itemSchema>

// Cupom (RF8)
export const couponSchema = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{3,20}$/, '3 a 20 letras, números, - ou _'),
  kind: z.enum(['PERCENT', 'FIXED']),
  value: num('Informe o valor').min(0, 'Não pode ser negativo'),
  cap: z.number().min(0).optional().or(z.nan().transform(() => undefined)), // teto do percentual, em reais
  minOrder: num('Informe o valor').min(0, 'Não pode ser negativo'),
  freeShipping: z.boolean(),
  startsAt: z.string().min(1, 'Informe a data inicial'),
  expiresAt: z.string().min(1, 'Informe a data final'),
  maxUses: num('Informe o limite').int('Use um número inteiro').min(1, 'Mínimo 1'),
  maxUsesPerCustomer: num('Informe o limite').int('Use um número inteiro').min(1, 'Mínimo 1'),
  active: z.boolean(),
}).refine((c) => c.kind !== 'PERCENT' || (c.value > 0 && c.value <= 100), { message: 'O percentual deve ficar entre 1 e 100', path: ['value'] })
  .refine((c) => c.expiresAt >= c.startsAt, { message: 'A data final não pode ser anterior à inicial', path: ['expiresAt'] })
export type CouponForm = z.infer<typeof couponSchema>

// Equipe
export const staffSchema = z.object({
  name: z.string().trim().min(3, 'Informe o nome completo'),
  email: z.email('E-mail inválido'),
  password: z.string().min(6, 'Mínimo de 6 caracteres'),
  role: z.enum(['COZINHEIRO', 'ENTREGADOR', 'ADMIN']),
})
export type StaffForm = z.infer<typeof staffSchema>
