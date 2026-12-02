import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AnyRole, CurrentUser, Roles } from '../decorators/auth.decorators.js';
import {
  AddressDto,
  ChangePasswordDto,
  UpdateProfileDto,
} from '../dtos/auth.dto.js';
import type { User } from '../models/index.js';
import { MeService } from '../services/me.service.js';
import { toUserView } from '../mappers/user.mapper.js';

@ApiTags('conta')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Não autenticado.' })
@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  @ApiOperation({ summary: 'Dados do usuário logado' })
  @Get()
  @AnyRole()
  get(@CurrentUser() user: User) {
    return toUserView(user);
  }

  @ApiOperation({
    summary: 'Altera nome e/ou telefone',
    description:
      'Campos opcionais. O e-mail é o login e não pode ser alterado.',
  })
  @ApiBadRequestResponse({ description: 'Nome ou telefone inválido.' })
  @ApiForbiddenResponse({ description: 'Só o papel CLIENTE.' })
  @Patch()
  @Roles('CLIENTE')
  update(@CurrentUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.me.updateProfile(user.id, dto);
  }

  @ApiOperation({
    summary: 'Altera a senha',
    description:
      'Exige a senha atual. Encerra todas as sessões (refresh tokens) e enfileira um e-mail avisando da troca.',
  })
  @ApiNoContentResponse({ description: 'Senha alterada.' })
  @ApiBadRequestResponse({
    description: 'Senha atual incorreta, nova senha inválida ou igual à atual.',
  })
  @ApiForbiddenResponse({ description: 'Só o papel CLIENTE.' })
  @Put('password')
  @Roles('CLIENTE')
  @HttpCode(204)
  changePassword(@CurrentUser() user: User, @Body() dto: ChangePasswordDto) {
    return this.me.changePassword(user.id, dto);
  }

  @ApiOperation({ summary: 'Exclui a conta (anonimiza os dados)' })
  @ApiNoContentResponse({ description: 'Conta anonimizada.' })
  @ApiConflictResponse({ description: 'Há pedido em andamento.' })
  @ApiForbiddenResponse({ description: 'Só o papel CLIENTE.' })
  @Delete()
  @Roles('CLIENTE')
  @HttpCode(204)
  remove(@CurrentUser() user: User) {
    return this.me.deleteAccount(user.id);
  }

  @ApiOperation({ summary: 'Lista os endereços do cliente' })
  @Get('addresses')
  @Roles('CLIENTE')
  addresses(@CurrentUser() user: User) {
    return this.me.addresses(user.id);
  }

  @ApiOperation({ summary: 'Cadastra um endereço' })
  @ApiBadRequestResponse({ description: 'Endereço inválido.' })
  @Post('addresses')
  @Roles('CLIENTE')
  addAddress(@CurrentUser() user: User, @Body() dto: AddressDto) {
    return this.me.addAddress(user.id, dto);
  }

  @ApiOperation({ summary: 'Substitui um endereço do cliente' })
  @ApiBadRequestResponse({ description: 'Endereço inválido.' })
  @ApiNotFoundResponse({
    description: 'Endereço inexistente ou de outro usuário.',
  })
  @Put('addresses/:id')
  @Roles('CLIENTE')
  updateAddress(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: AddressDto,
  ) {
    return this.me.updateAddress(user.id, id, dto);
  }

  @ApiOperation({
    summary: 'Remove um endereço',
    description: 'Pedidos já feitos guardam uma cópia e não são afetados.',
  })
  @ApiNoContentResponse({ description: 'Endereço removido.' })
  @ApiNotFoundResponse({
    description: 'Endereço inexistente ou de outro usuário.',
  })
  @Delete('addresses/:id')
  @Roles('CLIENTE')
  @HttpCode(204)
  removeAddress(@CurrentUser() user: User, @Param('id') id: string) {
    return this.me.removeAddress(user.id, id);
  }
}
