import { Module } from '@nestjs/common';
import { NotificationsModule } from './notifications.module.js';
import { MeController } from '../controllers/me.controller.js';
import { MeService } from '../services/me.service.js';
import { StaffController } from '../controllers/staff.controller.js';
import { StaffService } from '../services/staff.service.js';

@Module({
  imports: [NotificationsModule],
  controllers: [MeController, StaffController],
  providers: [MeService, StaffService],
})
export class UsersModule {}
