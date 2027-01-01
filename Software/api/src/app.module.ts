import { Module } from '@nestjs/common';
import { CatalogModule } from './catalog/catalog.module.ts';
import { DatabaseModule } from './database/database.module.ts';
import { HealthController } from './health/health.controller.ts';
import { OffersModule } from './offers/offers.module.ts';
import { StoresModule } from './stores/stores.module.ts';

@Module({
  imports: [DatabaseModule, CatalogModule, OffersModule, StoresModule],
  controllers: [HealthController],
})
export class AppModule {}
