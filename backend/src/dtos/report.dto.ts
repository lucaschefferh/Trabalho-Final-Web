import { IsOptional, Matches } from 'class-validator';

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class PeriodDto {
  @IsOptional()
  @Matches(DATE, { message: 'Data inicial inválida (AAAA-MM-DD).' })
  from?: string;

  @IsOptional()
  @Matches(DATE, { message: 'Data final inválida (AAAA-MM-DD).' })
  to?: string;
}
