import { Injectable } from '@nestjs/common';
import type { OfferDetail, OfferHistory } from '@cotizador/shared/api';
import { CatalogService } from '../catalog/catalog.service.ts';
import { AppError } from '../http/app-error.ts';
import { OfferRepository } from './offer.repository.ts';

/** Casos de uso de las ofertas y su historial. */
@Injectable()
export class OffersService {
  constructor(
    private readonly offers: OfferRepository,
    private readonly catalog: CatalogService,
  ) {}

  /** Ofertas publicadas de un producto. Puede no tener ninguna; si el producto no existe, avisa. */
  async ofProduct(productId: string): Promise<OfferDetail[]> {
    await this.catalog.find(productId);
    return this.offers.findByProduct(productId);
  }

  /** Una oferta oculta responde igual que una desconocida, para no revelar que existe. */
  async history(offerId: string): Promise<OfferHistory> {
    if (!(await this.offers.isPublished(offerId))) {
      throw new AppError('no-encontrado', 'Esa oferta ya no está en el catálogo.');
    }
    return { offerId, observations: await this.offers.findObservations(offerId) };
  }
}
