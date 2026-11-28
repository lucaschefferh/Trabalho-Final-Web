import { Injectable } from '@nestjs/common';
import type { PaymentMethod } from '../types/contract.js';
import { newId } from '../utils/helpers.js';

export interface ChargeInput {
  amountCents: number;
  method: PaymentMethod;
  cardLast4?: string;
}

// Classe abstrata para servir de token de injeção: trocar o gateway não toca na regra de pedidos (RF5).
export abstract class PaymentGateway {
  abstract charge(
    input: ChargeInput,
  ): Promise<{ approved: boolean; reference: string }>;
  abstract refund(reference: string): Promise<void>;
}

@Injectable()
export class MockPaymentGateway extends PaymentGateway {
  // Aprova por padrão; cartão final 0000 é recusado.
  async charge({ method, cardLast4 }: ChargeInput) {
    return {
      approved: !(method === 'CARTAO' && cardLast4 === '0000'),
      reference: `mock-${newId()}`,
    };
  }

  async refund() {}
}
