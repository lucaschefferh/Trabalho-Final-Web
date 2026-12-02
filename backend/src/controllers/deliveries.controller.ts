import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../decorators/auth.decorators.js';
import type { User } from '../models/index.js';
import { DeliveriesService } from '../services/deliveries.service.js';

@ApiTags('entregas')
@ApiBearerAuth()
@Roles('ENTREGADOR')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesService) {}

  @ApiOperation({
    summary: 'Fila: pedidos prontos para retirar',
    description:
      'Tudo sobre o pedido (itens com opções e observações, valores, cupom, forma de pagamento, horários), mas do cliente só o bairro. Endereço, nome e telefone só depois de aceitar.',
  })
  @Get('queue')
  queue() {
    return this.deliveries.queue();
  }

  @ApiOperation({
    summary: 'Minhas entregas',
    description:
      'Endereço e primeiro nome do cliente. O telefone (`customerPhone`) só aparece enquanto a entrega está em andamento.',
  })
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
