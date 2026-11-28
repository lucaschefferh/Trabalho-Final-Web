import { type ArgumentsHost, Catch, ConflictException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

// Duas requisições simultâneas podem passar pela checagem; a restrição do banco responde 409.
@Catch(QueryFailedError)
export class DatabaseErrorFilter extends BaseExceptionFilter {
  catch(error: QueryFailedError, host: ArgumentsHost) {
    const code = (error.driverError as { code?: string }).code;
    if (code === UNIQUE_VIOLATION || code === FOREIGN_KEY_VIOLATION)
      return super.catch(
        new ConflictException(
          'Os dados mudaram enquanto você salvava. Tente novamente.',
        ),
        host,
      );
    return super.catch(error, host);
  }
}
