import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class FeeBandDto {
  @IsNumber({}, { message: 'Informe a distância da faixa.' })
  @Max(1000)
  upToKm: number;

  @IsInt({ message: 'A taxa deve ser em centavos inteiros.' })
  @Max(10_000_000)
  feeCents: number;
}

export class ZoneDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  id?: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsNumber({}, { message: 'Todo bairro precisa de nome e distância.' })
  @Max(1000)
  km: number;

  @IsOptional()
  @IsString()
  @MaxLength(9)
  cepPrefix?: string;
}

export class DeliverySettingsDto {
  @IsInt({
    message: 'O valor mínimo para frete grátis deve ser em centavos inteiros.',
  })
  @Max(100_000_000)
  freeShippingMinCents: number;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => FeeBandDto)
  bands: FeeBandDto[];

  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ZoneDto)
  zones: ZoneDto[];
}

export class OpeningHourDto {
  @IsInt() day: number;
  @IsBoolean() closed: boolean;
  @IsString() @MaxLength(5) open: string;
  @IsString() @MaxLength(5) close: string;
}
