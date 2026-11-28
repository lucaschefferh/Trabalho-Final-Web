import { Module } from '@nestjs/common';
import { CouponsController } from '../controllers/coupons.controller.js';
import { CouponsService } from '../services/coupons.service.js';

@Module({
  controllers: [CouponsController],
  providers: [CouponsService],
})
export class CouponsModule {}
