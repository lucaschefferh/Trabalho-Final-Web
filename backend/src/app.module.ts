import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth.module.js';
import { CouponsModule } from './modules/coupons.module.js';
import { databaseOptions } from './database/options.js';
import { EventsModule } from './modules/events.module.js';
import { HealthController } from './controllers/health.controller.js';
import { MenuModule } from './modules/menu.module.js';
import { OrdersModule } from './modules/orders.module.js';
import { ReportsModule } from './modules/reports.module.js';
import { SettingsModule } from './modules/settings.module.js';
import { UsersModule } from './modules/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...databaseOptions(config.getOrThrow<string>('DATABASE_URL')),
        migrationsRun: true, // aplica as migrations pendentes ao subir
      }),
    }),
    AuthModule,
    UsersModule,
    MenuModule,
    SettingsModule,
    CouponsModule,
    OrdersModule,
    EventsModule,
    ReportsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
