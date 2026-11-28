import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  ValidateNested,
} from 'class-validator';

// Aqui só tipos e limites; as regras de negócio (com as mensagens do contrato) ficam em item.rules.ts.
const MAX_CENTS = 10_000_000;

export class ChoiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  id?: string;

  @IsString()
  @MaxLength(80)
  name: string;

  @IsInt({ message: 'Os preços devem ser em centavos inteiros.' })
  @Max(MAX_CENTS)
  priceCents: number;
}

export class OptionGroupDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  id?: string;

  @IsString()
  @MaxLength(80)
  name: string;

  @IsInt() min: number;
  @IsInt() max: number;

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ChoiceDto)
  choices: ChoiceDto[];
}

export class MenuItemDto {
  @IsString() categoryId: string;
  @IsString() @MaxLength(120) name: string;
  @IsString()
  @MaxLength(300, { message: 'A descrição pode ter no máximo 300 caracteres.' })
  description: string;

  @IsInt({ message: 'O preço deve ser em centavos inteiros.' })
  @Max(MAX_CENTS)
  priceCents: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsInt({ message: 'O estoque deve ser um número inteiro, zero ou mais.' })
  @Max(1_000_000)
  stock: number;

  @IsBoolean() active: boolean;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => OptionGroupDto)
  optionGroups: OptionGroupDto[];

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ChoiceDto)
  addons: ChoiceDto[];

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  removableIngredients: string[];
}

export class CategoryDto {
  @IsString()
  @MaxLength(80)
  name: string;
}
