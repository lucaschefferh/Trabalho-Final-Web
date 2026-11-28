import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { type Role, STAFF_ROLES } from '../types/contract.js';

export class NewStaffDto {
  @IsString()
  @MinLength(1, { message: 'Informe nome e um e-mail válido.' })
  @MaxLength(120)
  name: string;

  @IsEmail({}, { message: 'Informe nome e um e-mail válido.' })
  @MaxLength(160)
  email: string;

  @IsString()
  @MinLength(6, { message: 'A senha precisa ter ao menos 6 caracteres.' })
  @MaxLength(72, { message: 'A senha pode ter no máximo 72 caracteres.' })
  password: string;

  @IsIn(STAFF_ROLES, { message: 'Perfil inválido.' })
  role: Role;
}

export class ActiveDto {
  @IsBoolean()
  active: boolean;
}
