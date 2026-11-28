import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../decorators/auth.decorators.js';
import { ActiveDto, NewStaffDto } from '../dtos/staff.dto.js';
import type { User } from '../models/index.js';
import { StaffService } from '../services/staff.service.js';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/staff')
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get()
  list() {
    return this.staff.list();
  }

  @Post()
  create(@Body() dto: NewStaffDto) {
    return this.staff.create(dto);
  }

  @Put(':id/active')
  setActive(
    @CurrentUser() admin: User,
    @Param('id') id: string,
    @Body() { active }: ActiveDto,
  ) {
    return this.staff.setActive(admin.id, id, active);
  }
}
