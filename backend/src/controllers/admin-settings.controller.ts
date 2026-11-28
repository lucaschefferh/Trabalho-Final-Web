import { Body, Controller, Get, ParseArrayPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { Roles } from '../decorators/auth.decorators.js';
import { DeliverySettingsDto, OpeningHourDto } from '../dtos/settings.dto.js';
import { SettingsService } from '../services/settings.service.js';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('delivery')
  delivery() {
    return this.settings.deliverySettings();
  }

  @Put('delivery')
  saveDelivery(@Body() dto: DeliverySettingsDto) {
    return this.settings.saveDelivery(dto);
  }

  @Get('hours')
  hours() {
    return this.settings.hours();
  }

  @Put('hours')
  @ApiBody({ type: [OpeningHourDto] })
  saveHours(
    // O corpo é um array: precisa do ParseArrayPipe para validar cada item.
    @Body(
      new ParseArrayPipe({
        items: OpeningHourDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        errorHttpStatusCode: 422,
      }),
    )
    hours: OpeningHourDto[],
  ) {
    return this.settings.saveHours(hours);
  }
}
