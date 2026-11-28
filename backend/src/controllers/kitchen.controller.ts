import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../decorators/auth.decorators.js';
import type { User } from '../models/index.js';
import { KitchenService } from '../services/kitchen.service.js';

@ApiTags('cozinha')
@ApiBearerAuth()
@Roles('COZINHEIRO')
@Controller('kitchen/orders')
export class KitchenController {
  constructor(private readonly kitchen: KitchenService) {}

  @Get()
  list() {
    return this.kitchen.list();
  }

  @Post(':id/start')
  @HttpCode(200)
  start(@CurrentUser() user: User, @Param('id') id: string) {
    return this.kitchen.act('start', user, id);
  }

  @Post(':id/ready')
  @HttpCode(200)
  ready(@CurrentUser() user: User, @Param('id') id: string) {
    return this.kitchen.act('ready', user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.kitchen.act('cancel', user, id);
  }
}
