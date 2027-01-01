/**
 * Modelo de dominio del prototipo.
 *
 * Separa producto, tienda, sucursal, oferta y recolección. Internamente, cada
 * oferta conserva su historial de precios (PriceObservation) y cada recolección
 * registra su ejecución (CollectionRun).
 *
 * Los valores cerrados se declaran como tuplas: el tipo sale de ellas y la validación
 * de lo guardado las usa tal cual, así que no pueden quedar distintos.
 */

export const STORE_KINDS = ['especializada', 'multitienda'] as const;
export type StoreKind = (typeof STORE_KINDS)[number];

export interface Store {
  id: string;
  name: string;
  kind: StoreKind;
  website: string;
  description: string;
  /** Indica si la tienda vende online. Si no, sus ofertas online se ocultan (nunca se atribuyen a sucursales). */
  sellsOnline: boolean;
}

export interface Branch {
  id: string;
  storeId: string;
  name: string;
  address: string;
  commune: string;
  region: string;
  hours: string;
}

export const PRODUCT_TYPES = [
  'Set de construcción',
  'Model kit',
  'Figura de acción',
  'Figura de colección',
  'Figura de vinilo',
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_LINES = ['LEGO', 'Gundam', 'Anime', 'Funko', 'Transformers'] as const;
export type ProductLine = (typeof PRODUCT_LINES)[number];

/** Producto canónico: identifica una variante concreta (marca, franquicia, modelo, escala y edición). */
export interface Product {
  id: string;
  name: string;
  line: ProductLine;
  type: ProductType;
  brand: string;
  franchise: string;
  model: string;
  scale?: string;
  edition?: string;
  description: string;
}

/**
 * Disponibilidad tal como la informa la tienda.
 * - `in_stock`: la tienda informa stock.
 * - `out_of_stock`: la tienda informa agotado (la oferta se oculta).
 * - `unknown`: la página no informa stock (se muestra solo el precio).
 */
export const AVAILABILITIES = ['in_stock', 'out_of_stock', 'unknown'] as const;
export type Availability = (typeof AVAILABILITIES)[number];

/** Estado de la asociación entre la publicación de la tienda y el producto canónico. */
export const MATCH_STATUSES = ['confirmed', 'pending', 'rejected'] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export interface Offer {
  id: string;
  /** Producto canónico asociado; en asociaciones pendientes es la sugerencia del recolector. */
  productId: string;
  storeId: string;
  /** `null` = oferta online; en otro caso, sucursal específica. */
  branchId: string | null;
  /** Título tal como aparece en la tienda. */
  sourceTitle: string;
  /** Precio entero en CLP; `null` cuando la fuente no entregó datos del producto. */
  price: number | null;
  url: string;
  /** Fecha ISO 8601 de la última observación válida. */
  observedAt: string;
  availability: Availability;
  /** Vendedor, en multitiendas con marketplace. */
  seller?: string;
  /** Condiciones de envío o retiro publicadas por la tienda (solo informativas). */
  shippingInfo?: string;
  matchStatus: MatchStatus;
}

export interface PriceObservation {
  offerId: string;
  /** Fecha ISO 8601. */
  observedAt: string;
  price: number;
}

export const RUN_STATUSES = ['ok', 'parcial', 'fallida'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export interface CollectionRun {
  id: string;
  storeId: string;
  startedAt: string;
  finishedAt: string;
  status: RunStatus;
  offersRead: number;
  errors: number;
  message: string;
}

export interface QuoteItem {
  offerId: string;
  quantity: number;
}

export interface CatalogData {
  stores: Store[];
  branches: Branch[];
  products: Product[];
  offers: Offer[];
  observations: PriceObservation[];
  runs: CollectionRun[];
}
