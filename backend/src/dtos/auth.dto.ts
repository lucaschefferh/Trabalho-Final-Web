import { Type } from 'class-transformer';
import {
  Equals,
  IsDefined,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class AddressDto {
  @Matches(/^\d{5}-?\d{3}$/, { message: 'CEP inválido (ex.: 85892-000).' })
  cep: string;

  @IsString()
  @IsNotEmpty({ message: 'Selecione o bairro.' })
  @MaxLength(100)
  neighborhood: string;

  @IsString()
  @MinLength(3, { message: 'Informe a rua.' })
  @MaxLength(150)
  street: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe o número.' })
  @MaxLength(20)
  number: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  complement?: string;
}

const PASSWORD_MIN = 'A senha precisa ter ao menos 6 caracteres.';
const PASSWORD_MAX = 'A senha pode ter no máximo 72 caracteres.'; // limite do bcrypt

export class RegisterDto {
  @IsString()
  @MinLength(3, { message: 'Informe seu nome completo.' })
  @MaxLength(120)
  name: string;

  @IsEmail({}, { message: 'E-mail inválido.' })
  @MaxLength(160)
  email: string;

  @Matches(/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/, {
    message: 'Telefone inválido (ex.: (45) 90000-0000).',
  })
  phone: string;

  @IsString()
  @MinLength(6, { message: PASSWORD_MIN })
  @MaxLength(72, { message: PASSWORD_MAX })
  password: string;

  @Equals(true, { message: 'É necessário aceitar os termos.' })
  consent: boolean;

  @IsDefined({ message: 'Informe o endereço de entrega.' })
  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;
}

export class EmailDto {
  @IsEmail({}, { message: 'E-mail inválido.' })
  email: string;
}

export class ConfirmEmailDto extends EmailDto {
  @Matches(/^\d{6}$/, { message: 'O código tem 6 números.' })
  code: string;
}

export class LoginDto extends EmailDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe a senha.' })
  @MaxLength(200)
  password: string;
}

export class TokenDto {
  @IsString()
  @IsNotEmpty({ message: 'Link inválido ou expirado.' })
  token: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsString()
  @MinLength(6, { message: PASSWORD_MIN })
  @MaxLength(72, { message: PASSWORD_MAX })
  password: string;
}
