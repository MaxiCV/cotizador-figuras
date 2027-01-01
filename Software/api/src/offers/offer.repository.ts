import type { OfferDetail, OfferHistory } from '@cotizador/shared/api';

/** Lo que los casos de uso de ofertas necesitan del almacenamiento. Solo trae ofertas publicadas. */
export abstract class OfferRepository {
  /** De menor a mayor precio. */
  abstract findByProduct(productId: string): Promise<OfferDetail[]>;
  abstract isPublished(offerId: string): Promise<boolean>;
  /** De la observación más antigua a la más reciente. */
  abstract findObservations(offerId: string): Promise<OfferHistory['observations']>;
}
