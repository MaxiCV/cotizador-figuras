import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.ts';
import { OfferRepository } from './offer.repository.ts';
import { OffersController } from './offers.controller.ts';
import { OffersService } from './offers.service.ts';
import { PostgresOfferRepository } from './postgres-offer.repository.ts';

@Module({
  imports: [CatalogModule],
  controllers: [OffersController],
  providers: [OffersService, { provide: OfferRepository, useClass: PostgresOfferRepository }],
})
export class OffersModule {}
