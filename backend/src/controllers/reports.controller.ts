import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../decorators/auth.decorators.js';
import { PeriodDto } from '../dtos/report.dto.js';
import { ReportsService } from '../services/reports.service.js';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  report(@Query() { from, to }: PeriodDto) {
    return this.reports.build(from, to);
  }
}
