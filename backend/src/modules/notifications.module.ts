import { Module } from '@nestjs/common';
import { NotificationsService } from '../services/notifications.service.js';
import { OutboxJob } from '../jobs/outbox.job.js';

@Module({
  providers: [NotificationsService, OutboxJob],
  exports: [NotificationsService],
})
export class NotificationsModule {}
