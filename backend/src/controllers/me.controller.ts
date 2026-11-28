import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AnyRole, CurrentUser, Roles } from '../decorators/auth.decorators.js';
import { AddressDto } from '../dtos/auth.dto.js';
import type { User } from '../models/index.js';
import { MeService } from '../services/me.service.js';
import { toUserView } from '../mappers/user.mapper.js';

@ApiTags('conta')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get()
  @AnyRole()
  get(@CurrentUser() user: User) {
    return toUserView(user);
  }

  @Delete()
  @Roles('CLIENTE')
  @HttpCode(204)
  remove(@CurrentUser() user: User) {
    return this.me.deleteAccount(user.id);
  }

  @Get('addresses')
  @Roles('CLIENTE')
  addresses(@CurrentUser() user: User) {
    return this.me.addresses(user.id);
  }

  @Post('addresses')
  @Roles('CLIENTE')
  addAddress(@CurrentUser() user: User, @Body() dto: AddressDto) {
    return this.me.addAddress(user.id, dto);
  }
}
