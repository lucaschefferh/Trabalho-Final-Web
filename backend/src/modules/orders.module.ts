import { Module } from '@nestjs/common';
import { EventsModule } from './events.module.js';
import { NotificationsModule } from './notifications.module.js';
import {
  MockPaymentGateway,
  PaymentGateway,
} from '../services/payment.gateway.js';
import { SettingsModule } from './settings.module.js';
import { AdminOrdersController } from '../controllers/admin-orders.controller.js';
import { DeliveriesController } from '../controllers/deliveries.controller.js';
import { ExpirationJob } from '../jobs/expiration.job.js';
import { KitchenController } from '../controllers/kitchen.controller.js';
import { OrderLifecycle } from '../services/order-lifecycle.service.js';
import { OrdersController } from '../controllers/orders.controller.js';
import { OrdersService } from '../services/orders.service.js';
import { AdminOrdersService } from '../services/admin-orders.service.js';
import { DeliveriesService } from '../services/deliveries.service.js';
import { KitchenService } from '../services/kitchen.service.js';

@Module({
  imports: [EventsModule, NotificationsModule, SettingsModule],
  controllers: [
    OrdersController,
    KitchenController,
    DeliveriesController,
    AdminOrdersController,
  ],
  providers: [
    OrdersService,
    KitchenService,
    DeliveriesService,
    AdminOrdersService,
    OrderLifecycle,
    ExpirationJob,
    { provide: PaymentGateway, useClass: MockPaymentGateway },
  ],
})
export class OrdersModule {}
