import { HttpException } from '@nestjs/common';

const NAMES: Record<number, string> = {
  400: 'Bad Request',
  402: 'Payment Required',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
};

// Erro de regra de negócio, já no formato de erro do Nest ({ statusCode, message, error }).
export class RuleError extends HttpException {
  constructor(status: number, message: string) {
    super(
      { statusCode: status, message, error: NAMES[status] ?? 'Error' },
      status,
    );
  }
}
