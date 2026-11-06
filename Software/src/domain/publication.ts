import type { Branch, CatalogData, Offer, Product, Store } from '../types';

/**
 * Reglas de publicación de ofertas (plan de lanzamiento, sección 2):
 * - Si la fuente no entrega datos del producto, o lo informa agotado, la oferta se oculta
 *   (no se borra, para conservar su historial de precios).
 * - Si la página no informa stock, se muestra solo el precio.
 * - Un producto sin ofertas publicables se oculta del catálogo.
 * - Solo se comparan ofertas con asociación confirmada al producto canónico.
 */

export type HiddenReason =
  | 'asociacion-pendiente'
  | 'asociacion-rechazada'
  | 'sin-datos'
  | 'agotado'
  | 'tienda-inexistente'
  | 'sucursal-inexistente';

export const HIDDEN_REASON_LABEL: Record<HiddenReason, string> = {
  'asociacion-pendiente': 'Asociación pendiente de revisión',
  'asociacion-rechazada': 'Asociación rechazada',
  'sin-datos': 'La fuente no entregó datos del producto',
  agotado: 'La tienda informa agotado',
  'tienda-inexistente': 'Tienda eliminada',
  'sucursal-inexistente': 'Sucursal eliminada',
};

type Lookup = Pick<CatalogData, 'stores' | 'branches'>;

/** Devuelve el motivo por el que una oferta no se publica, o `null` si es publicable. */
export function hiddenReason(offer: Offer, data: Lookup): HiddenReason | null {
  if (offer.matchStatus === 'pending') return 'asociacion-pendiente';
  if (offer.matchStatus === 'rejected') return 'asociacion-rechazada';
  if (!data.stores.some((s) => s.id === offer.storeId)) return 'tienda-inexistente';
  if (offer.branchId !== null && !data.branches.some((b) => b.id === offer.branchId && b.storeId === offer.storeId)) {
    return 'sucursal-inexistente';
  }
  if (offer.price === null || !Number.isSafeInteger(offer.price) || offer.price <= 0) return 'sin-datos';
  if (offer.availability === 'out_of_stock') return 'agotado';
  return null;
}

export function isOfferPublishable(offer: Offer, data: Lookup): boolean {
  return hiddenReason(offer, data) === null;
}

/** Ofertas publicables de un producto, ordenadas por precio ascendente. */
export function publishableOffers(data: CatalogData, productId: string): Offer[] {
  return data.offers
    .filter((o) => o.productId === productId && isOfferPublishable(o, data))
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
}

export function isProductVisible(data: CatalogData, productId: string): boolean {
  return publishableOffers(data, productId).length > 0;
}

export function visibleProducts(data: CatalogData): Product[] {
  return data.products.filter((p) => isProductVisible(data, p.id));
}

export function lowestPrice(offers: Offer[]): number | null {
  const prices = offers.map((o) => o.price).filter((p): p is number => p !== null);
  return prices.length ? Math.min(...prices) : null;
}

export function findStore(data: Lookup, id: string): Store | undefined {
  return data.stores.find((s) => s.id === id);
}

export function findBranch(data: Lookup, id: string | null): Branch | undefined {
  return id === null ? undefined : data.branches.find((b) => b.id === id);
}

/** Texto del ámbito de una oferta: nunca atribuye una oferta online a una sucursal. */
export function scopeLabel(offer: Offer, data: Lookup): string {
  if (offer.branchId === null) return 'Online';
  const branch = findBranch(data, offer.branchId);
  return branch ? `${branch.name} (${branch.commune})` : 'Sucursal eliminada';
}
