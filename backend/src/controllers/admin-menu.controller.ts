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
import { CategoryDto, MenuItemDto } from '../dtos/menu.dto.js';
import { MenuService } from '../services/menu.service.js';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminMenuController {
  constructor(private readonly menus: MenuService) {}

  @Get('menu')
  menu() {
    return this.menus.menu({ onlyActive: false });
  }

  @Post('items')
  createItem(@Body() dto: MenuItemDto) {
    return this.menus.createItem(dto);
  }

  @Put('items/:id')
  updateItem(@Param('id') id: string, @Body() dto: MenuItemDto) {
    return this.menus.updateItem(id, dto);
  }

  @Post('categories')
  createCategory(@Body() { name }: CategoryDto) {
    return this.menus.createCategory(name);
  }

  @Put('categories/:id')
  renameCategory(@Param('id') id: string, @Body() { name }: CategoryDto) {
    return this.menus.renameCategory(id, name);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  deleteCategory(@Param('id') id: string) {
    return this.menus.deleteCategory(id);
  }
}
