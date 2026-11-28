import type { OrderStatus } from '../types/contract.js';

// Regras de avaliação (RF9). Contrato: frontend/mocks/reviews.spec.ts.
export const MAX_COMMENT = 300;

export interface RuleResult {
  status: number;
  message: string;
}

export function validateReview(
  order: {
    status: OrderStatus;
    reviews: { target: string }[];
    courierName?: string | null;
  },
  input: { target?: unknown; rating?: unknown; comment?: unknown },
): RuleResult | null {
  if (input.target !== 'ORDER' && input.target !== 'COURIER')
    return {
      status: 422,
      message: 'Escolha o que avaliar: o pedido ou o entregador.',
    };
  const rating = input.rating;
  if (
    typeof rating !== 'number' ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  )
    return {
      status: 422,
      message: 'A nota deve ser um número inteiro de 1 a 5.',
    };
  if (input.comment != null && typeof input.comment !== 'string')
    return { status: 422, message: 'O comentário deve ser um texto.' };
  if ((input.comment ?? '').length > MAX_COMMENT)
    return {
      status: 422,
      message: `O comentário pode ter no máximo ${MAX_COMMENT} caracteres.`,
    };
  // Bloqueada antes de "Entregue"
  if (order.status !== 'ENTREGUE')
    return {
      status: 409,
      message: 'Você só pode avaliar depois que o pedido for entregue.',
    };
  if (input.target === 'COURIER' && !order.courierName)
    return {
      status: 409,
      message: 'Este pedido não teve entregador para avaliar.',
    };
  if (order.reviews.some((r) => r.target === input.target))
    return {
      status: 409,
      message:
        input.target === 'ORDER'
          ? 'Você já avaliou este pedido.'
          : 'Você já avaliou o entregador deste pedido.',
    };
  return null;
}

// Média com uma casa decimal. Sem notas → null (e não 0).
export const average = (ratings: number[]): number | null =>
  ratings.length
    ? Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) /
      10
    : null;
