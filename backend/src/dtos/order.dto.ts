import { Type } from 'class-transformer';
import {
  Allow,
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  FULFILLMENTS,
  type Fulfillment,
  ORDER_STATUSES,
  type OrderStatus,
  type PaymentMethod,
} from '../types/contract.js';

export class OrderLineDto {
  @IsString()
  @MaxLength(40)
  itemId: string;

  @IsInt({ message: 'Quantidade inválida.' })
  @Min(1, { message: 'Quantidade inválida.' })
  @Max(99)
  quantity: number;

  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  choiceIds: string[];

  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  addonIds: string[];

  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  removedIngredients: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200, {
    message: 'A observação pode ter no máximo 200 caracteres.',
  })
  note?: string;
}

// Só ids e quantidades: preços e totais são sempre calculados aqui (nunca vêm do front).
export class QuoteDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Carrinho vazio.' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines: OrderLineDto[];

  // Sem o campo, vale ENTREGA (compatível com quem já chamava a API assim).
  @IsOptional()
  @IsIn(FULFILLMENTS, { message: 'Escolha entrega ou retirada.' })
  fulfillment?: Fulfillment;

  // Na retirada não há endereço do cliente.
  @ValidateIf((o: QuoteDto) => o.fulfillment !== 'RETIRADA')
  @IsString({ message: 'Endereço inválido.' })
  addressId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  couponCode?: string;
}

export class PayDto {
  @IsIn(['PIX', 'CARTAO'], { message: 'Forma de pagamento inválida.' })
  method: PaymentMethod;

  @ValidateIf((o: PayDto) => o.method === 'CARTAO')
  @Matches(/^\d{4}$/, { message: 'Informe os 4 últimos dígitos do cartão.' })
  cardLast4?: string;
}

// Os três campos são validados em review.rules.ts, com as mensagens e status do contrato.
export class ReviewDto {
  @Allow() target?: unknown;
  @Allow() rating?: unknown;
  @Allow() comment?: unknown;
}

export class OrderFilterDto {
  @IsOptional()
  @IsIn(ORDER_STATUSES, { message: 'Situação inválida.' })
  status?: OrderStatus;
}
