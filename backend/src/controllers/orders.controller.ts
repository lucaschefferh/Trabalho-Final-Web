import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../decorators/auth.decorators.js';
import type { User } from '../models/index.js';
import { PayDto, QuoteDto, ReviewDto } from '../dtos/order.dto.js';
import { OrdersService } from '../services/orders.service.js';

@ApiTags('cliente')
@ApiBearerAuth()
@Roles('CLIENTE')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('quote')
  @HttpCode(200)
  quote(@CurrentUser() user: User, @Body() dto: QuoteDto) {
    return this.orders.quote(user, dto);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() dto: QuoteDto) {
    return this.orders.create(user, dto);
  }

  @Post(':id/pay')
  @HttpCode(200)
  pay(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: PayDto) {
    return this.orders.pay(user, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.orders.cancel(user, id);
  }

  @Post(':id/reviews')
  review(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: ReviewDto,
  ) {
    return this.orders.review(user, id, dto);
  }

  @Get()
  list(@CurrentUser() user: User) {
    return this.orders.list(user);
  }

  @Get(':id')
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.orders.get(user, id);
  }
}
