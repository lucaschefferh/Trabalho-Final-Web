import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../decorators/auth.decorators.js';
import { CouponDto } from '../dtos/coupon.dto.js';
import { CouponsService } from '../services/coupons.service.js';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Get()
  list() {
    return this.coupons.list();
  }

  @Post()
  create(@Body() dto: CouponDto) {
    return this.coupons.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: CouponDto) {
    return this.coupons.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.coupons.remove(id);
  }
}
