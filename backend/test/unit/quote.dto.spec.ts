import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { QuoteDto } from '../../src/dtos/order.dto.js';

const lines = [
  {
    itemId: 'i1',
    quantity: 1,
    choiceIds: [],
    addonIds: [],
    removedIngredients: [],
  },
];
const errorsOf = async (body: object) =>
  (await validate(plainToInstance(QuoteDto, { lines, ...body }))).map(
    (e) => e.property,
  );

describe('QuoteDto: entrega ou retirada', () => {
  it('entrega exige o endereço (e é o padrão quando a forma não vem)', async () => {
    expect(await errorsOf({ addressId: 'a1' })).toEqual([]);
    expect(await errorsOf({ fulfillment: 'ENTREGA', addressId: 'a1' })).toEqual(
      [],
    );
    expect(await errorsOf({})).toContain('addressId');
    expect(await errorsOf({ fulfillment: 'ENTREGA' })).toContain('addressId');
  });

  it('retirada não precisa de endereço', async () => {
    expect(await errorsOf({ fulfillment: 'RETIRADA' })).toEqual([]);
  });

  it('recusa forma de atendimento desconhecida', async () => {
    expect(await errorsOf({ fulfillment: 'DRONE', addressId: 'a1' })).toContain(
      'fulfillment',
    );
  });
});
