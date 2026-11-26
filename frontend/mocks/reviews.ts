import type { Order, ReviewInput } from '@/lib/types'

// Regras de avaliação (PRD RF9). O back-end precisa repetir exatamente estas validações.
export const MAX_COMMENT = 300

export interface RuleResult { status: number; message: string }

export function validateReview(order: Pick<Order, 'status' | 'reviews' | 'courierName'>, input: ReviewInput): RuleResult | null {
  if (input.target !== 'ORDER' && input.target !== 'COURIER') return { status: 422, message: 'Escolha o que avaliar: o pedido ou o entregador.' }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) return { status: 422, message: 'A nota deve ser um número inteiro de 1 a 5.' }
  if ((input.comment ?? '').length > MAX_COMMENT) return { status: 422, message: `O comentário pode ter no máximo ${MAX_COMMENT} caracteres.` }
  // Bloqueada antes de "Entregue" (aceite do RF9)
  if (order.status !== 'ENTREGUE') return { status: 409, message: 'Você só pode avaliar depois que o pedido for entregue.' }
  if (input.target === 'COURIER' && !order.courierName) return { status: 409, message: 'Este pedido não teve entregador para avaliar.' }
  // Uma avaliação de cada tipo por pedido
  if ((order.reviews ?? []).some((r) => r.target === input.target)) return { status: 409, message: input.target === 'ORDER' ? 'Você já avaliou este pedido.' : 'Você já avaliou o entregador deste pedido.' }
  return null
}

// Média com uma casa decimal (4,666… → 4,7). Sem notas → null (e não 0, que seria uma nota ruim inventada).
export const average = (ratings: number[]): number | null =>
  ratings.length ? Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10 : null
