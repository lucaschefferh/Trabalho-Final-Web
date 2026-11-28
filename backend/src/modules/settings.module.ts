import { Module } from '@nestjs/common';
import { AdminSettingsController } from '../controllers/admin-settings.controller.js';
import { StoreController } from '../controllers/store.controller.js';
import { SettingsService } from '../services/settings.service.js';

@Module({
  controllers: [StoreController, AdminSettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
