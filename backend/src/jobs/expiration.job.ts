import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { OrderLifecycle } from '../services/order-lifecycle.service.js';

@Injectable()
export class ExpirationJob {
  private readonly logger = new Logger(ExpirationJob.name);

  constructor(private readonly lifecycle: OrderLifecycle) {}

  @Interval(30_000)
  async run() {
    try {
      await this.lifecycle.expireDue();
    } catch (error) {
      this.logger.error(
        `Falha ao expirar pedidos: ${(error as Error).message}`,
      );
    }
  }
}
