/**
 * Respuestas de la API, según el contrato de Documentacion/Arquitectura.md.
 * La API las produce y sus clientes las leen: con un solo tipo no pueden quedar distintas.
 */
import type { Availability, StoreKind } from './types.ts';

/** Registro que se cita desde otro. */
export interface Reference {
  id: string;
  name: string;
}

/** Tarjeta del catálogo. Precio y conteos consideran solo las ofertas que cumplen el filtro de tienda. */
export interface CatalogEntry {
  id: string;
  name: string;
  line: Reference;
  brand: string;
  franchise: string;
  lowestPrice: number;
  offerCount: number;
  storeCount: number;
}

/** Opciones de los filtros, calculadas sobre todo el catálogo. */
export interface CatalogOptions {
  types: Reference[];
  brands: string[];
  franchises: string[];
  stores: Reference[];
}

/** `GET /products` */
export interface CatalogPage {
  products: CatalogEntry[];
  page: number;
  pageSize: number;
  /** Resultados de todas las páginas. */
  total: number;
  filters: CatalogOptions;
}

/** `GET /products/:id` */
export interface ProductDetail {
  id: string;
  name: string;
  line: Reference;
  type: Reference;
  brand: string;
  franchise: string;
  model: string;
  scale: string | null;
  edition: string | null;
  description: string;
}

/** Oferta publicada, en `GET /products/:id/offers`. */
export interface OfferDetail {
  id: string;
  store: Reference & { kind: StoreKind };
  /** `null` = oferta online. */
  branch: (Reference & { commune: string }) | null;
  price: number;
  availability: Availability;
  seller: string | null;
  shippingInfo: string | null;
  url: string;
  /** Fecha ISO 8601 en UTC. */
  observedAt: string;
}

/** `GET /offers/:id/history`, de la observación más antigua a la más reciente. */
export interface OfferHistory {
  offerId: string;
  observations: { observedAt: string; price: number }[];
}
