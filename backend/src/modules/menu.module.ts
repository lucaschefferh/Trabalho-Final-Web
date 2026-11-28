import { Module } from '@nestjs/common';
import { AdminMenuController } from '../controllers/admin-menu.controller.js';
import { MenuController } from '../controllers/menu.controller.js';
import { MenuService } from '../services/menu.service.js';

@Module({
  controllers: [MenuController, AdminMenuController],
  providers: [MenuService],
})
export class MenuModule {}
