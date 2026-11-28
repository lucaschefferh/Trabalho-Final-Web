import { average, validateReview } from '../../src/rules/review.rules.js';

const order = (o: Partial<Parameters<typeof validateReview>[0]> = {}) => ({
  status: 'ENTREGUE' as const,
  reviews: [] as { target: string }[],
  courierName: 'Entregador Demo',
  ...o,
});

describe('avaliações (RF9, contrato para o back-end)', () => {
  it('aceita nota de 1 a 5 em pedido entregue', () => {
    for (const rating of [1, 3, 5])
      expect(validateReview(order(), { target: 'ORDER', rating })).toBeNull();
  });
  it('bloqueia antes de "Entregue", em qualquer outro status', () => {
    for (const status of [
      'AGUARDANDO_PAGAMENTO',
      'PAGO',
      'EM_PREPARO',
      'PRONTO',
      'SAIU_PARA_ENTREGA',
      'CANCELADO',
    ] as const)
      expect(
        validateReview(order({ status }), { target: 'ORDER', rating: 5 }),
      ).toMatchObject({
        status: 409,
        message: expect.stringMatching(/depois que o pedido for entregue/),
      });
  });
  it('rejeita nota fora de 1–5, decimal ou não numérica', () => {
    for (const rating of [0, 6, -1, 4.5, Number.NaN])
      expect(
        validateReview(order(), { target: 'ORDER', rating }),
      ).toMatchObject({ status: 422 });
  });
  it('uma avaliação de cada tipo por pedido, mas pedido e entregador são independentes', () => {
    const o = order({ reviews: [{ target: 'ORDER' }] });
    expect(validateReview(o, { target: 'ORDER', rating: 5 })).toMatchObject({
      status: 409,
      message: 'Você já avaliou este pedido.',
    });
    expect(validateReview(o, { target: 'COURIER', rating: 5 })).toBeNull();
  });
  it('não avalia entregador que não existiu', () => {
    expect(
      validateReview(order({ courierName: undefined }), {
        target: 'COURIER',
        rating: 5,
      }),
    ).toMatchObject({ status: 409 });
  });
  it('limita o comentário a 300 caracteres (e ele é opcional)', () => {
    expect(
      validateReview(order(), {
        target: 'ORDER',
        rating: 5,
        comment: 'a'.repeat(300),
      }),
    ).toBeNull();
    expect(
      validateReview(order(), {
        target: 'ORDER',
        rating: 5,
        comment: 'a'.repeat(301),
      }),
    ).toMatchObject({ status: 422 });
    expect(validateReview(order(), { target: 'ORDER', rating: 5 })).toBeNull();
  });
  it('alvo inválido é recusado', () => {
    expect(
      validateReview(order(), { target: 'RESTAURANTE' as never, rating: 5 }),
    ).toMatchObject({ status: 422 });
  });
  it('média do entregador com uma casa decimal; sem notas é null (não 0)', () => {
    expect(average([5, 4, 5])).toBe(4.7);
    expect(average([5, 5])).toBe(5);
    expect(average([1, 2])).toBe(1.5);
    expect(average([])).toBeNull();
  });
});
