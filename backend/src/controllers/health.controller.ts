import { Controller, Get } from '@nestjs/common';
import { Public } from '../decorators/auth.decorators.js';

@Controller('health')
export class HealthController {
  @Get()
  @Public()
  check() {
    return { status: 'ok' };
  }
}
