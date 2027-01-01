import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module.ts';
import { HealthController } from './health/health.controller.ts';
import { StoresModule } from './stores/stores.module.ts';

@Module({
  imports: [DatabaseModule, StoresModule],
  controllers: [HealthController],
})
export class AppModule {}
