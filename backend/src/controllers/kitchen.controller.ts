import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../decorators/auth.decorators.js';
import type { User } from '../models/index.js';
import { KitchenService } from '../services/kitchen.service.js';

@ApiTags('cozinha')
@ApiBearerAuth()
@Roles('COZINHEIRO')
@Controller('kitchen/orders')
export class KitchenController {
  constructor(private readonly kitchen: KitchenService) {}

  @ApiOperation({ summary: 'Fila da cozinha (pagos e em preparo)' })
  @Get()
  list() {
    return this.kitchen.list();
  }

  @ApiOperation({
    summary: 'Histórico: últimos 20 pedidos atendidos',
    description:
      'Prontos, a caminho, entregues e cancelados (só pedidos que foram pagos), do mais recente para o mais antigo. Mostra o primeiro nome do cliente, nunca endereço nem telefone.',
  })
  @Get('history')
  history() {
    return this.kitchen.history();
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

  @ApiOperation({
    summary: 'Entrega o pedido de retirada ao cliente',
    description:
      'Só para pedidos de retirada que estão prontos. Pedido de entrega recebe 409: quem leva é o entregador.',
  })
  @Post(':id/handover')
  @HttpCode(200)
  handover(@CurrentUser() user: User, @Param('id') id: string) {
    return this.kitchen.act('handover', user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.kitchen.act('cancel', user, id);
  }
}
