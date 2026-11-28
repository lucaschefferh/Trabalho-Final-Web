import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../decorators/auth.decorators.js';
import { MenuService } from '../services/menu.service.js';

@ApiTags('público')
@Controller('menu')
export class MenuController {
  constructor(private readonly menus: MenuService) {}

  @Get()
  @Public()
  menu() {
    return this.menus.menu({ onlyActive: true });
  }
}
