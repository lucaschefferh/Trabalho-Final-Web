import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../decorators/auth.decorators.js';
import type { User } from '../models/index.js';
import { DeliveriesService } from '../services/deliveries.service.js';

@ApiTags('entregas')
@ApiBearerAuth()
@Roles('ENTREGADOR')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesService) {}

  @Get('queue')
  queue() {
    return this.deliveries.queue();
  }

  @Get('mine')
  mine(@CurrentUser() user: User) {
    return this.deliveries.mine(user.id);
  }

  @Post(':id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: User, @Param('id') id: string) {
    return this.deliveries.accept(user, id);
  }

  @Post(':id/deliver')
  @HttpCode(200)
  deliver(@CurrentUser() user: User, @Param('id') id: string) {
    return this.deliveries.deliver(user, id);
  }
}
