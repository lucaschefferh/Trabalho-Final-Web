import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../decorators/auth.decorators.js';
import { SettingsService } from '../services/settings.service.js';

@ApiTags('público')
@Public()
@Controller()
export class StoreController {
  constructor(private readonly settings: SettingsService) {}

  @Get('store/status')
  status() {
    return this.settings.status();
  }

  @Get('delivery/neighborhoods')
  neighborhoods() {
    return this.settings.neighborhoods();
  }
}
