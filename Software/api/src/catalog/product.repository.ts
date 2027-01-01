import type { CatalogEntry, CatalogOptions, ProductDetail } from '@cotizador/shared/api';
import type { CatalogFilters } from '@cotizador/shared/domain/filters';

/** Búsqueda en el catálogo. Un texto vacío o un precio `null` no filtran; `type` es un identificador. */
export interface CatalogSearch extends CatalogFilters {
  /** Desde 1. */
  page: number;
  pageSize: number;
}

/** Lo que los casos de uso del catálogo necesitan del almacenamiento. */
export abstract class ProductRepository {
  /** Una página de los productos con ofertas publicadas que cumplen la búsqueda, y cuántos son en total. */
  abstract search(search: CatalogSearch): Promise<{ products: CatalogEntry[]; total: number }>;
  abstract findOptions(): Promise<CatalogOptions>;
  /** Un producto, aunque no tenga ofertas publicadas. */
  abstract find(id: string): Promise<ProductDetail | undefined>;
}
