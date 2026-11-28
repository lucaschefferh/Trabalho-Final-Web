import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
} from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class CouponDto {
  @IsString()
  @MaxLength(40)
  code: string;

  @IsIn(['PERCENT', 'FIXED'], { message: 'Tipo de desconto inválido.' })
  kind: 'PERCENT' | 'FIXED';

  @IsInt({ message: 'O valor do desconto deve ser um número inteiro.' })
  @Max(10_000_000)
  value: number;

  @IsOptional()
  @IsInt()
  @Max(10_000_000)
  capCents?: number;

  @IsInt({ message: 'O pedido mínimo deve ser em centavos inteiros.' })
  @Max(10_000_000)
  minOrderCents: number;

  @IsBoolean() freeShipping: boolean;

  @Matches(DATE, { message: 'Informe a data inicial.' })
  startsAt: string;

  @Matches(DATE, { message: 'Informe a data final.' })
  expiresAt: string;

  @IsInt({ message: 'Os limites de uso devem ser de pelo menos 1.' })
  @Max(1_000_000)
  maxUses: number;

  @IsInt({ message: 'Os limites de uso devem ser de pelo menos 1.' })
  @Max(1_000_000)
  maxUsesPerCustomer: number;

  @IsBoolean() active: boolean;
}
