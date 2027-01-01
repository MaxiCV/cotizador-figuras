import type { Branch, CatalogData, Offer, Product, Store } from '../types.ts';

/**
 * Reglas de publicación de ofertas (plan de lanzamiento, sección 2):
 * - Si la fuente no entrega datos del producto, o lo informa agotado, la oferta se oculta
 *   (no se borra, para conservar su historial de precios).
 * - Si la página no informa stock, se muestra solo el precio.
 * - Un producto sin ofertas publicables se oculta del catálogo.
 * - Solo se comparan ofertas con asociación confirmada al producto canónico.
 * - Una oferta necesita un lugar de venta vigente: su sucursal o, si es online, una tienda que venda online.
 *
 * Las pantallas reciben las ofertas ya resueltas: `PublishedOffer` en las públicas y `AdminOfferView` en administración.
 */

export type HiddenReason =
  | 'asociacion-pendiente'
  | 'asociacion-rechazada'
  | 'sin-datos'
  | 'agotado'
  | 'tienda-inexistente'
  | 'sucursal-inexistente'
  | 'sin-venta-online';

const HIDDEN_REASON_LABEL: Record<HiddenReason, string> = {
  'asociacion-pendiente': 'Asociación pendiente de revisión',
  'asociacion-rechazada': 'Asociación rechazada',
  'sin-datos': 'La fuente no entregó datos del producto',
  agotado: 'La tienda informa agotado',
  'tienda-inexistente': 'Tienda eliminada',
  'sucursal-inexistente': 'Sucursal eliminada',
  'sin-venta-online': 'La tienda no vende online',
};

/**
 * Oferta publicada, lista para mostrar: tiene precio y un lugar de venta vigente.
 * No trae su historial, que se consulta aparte.
 */
export interface PublishedOffer extends Offer {
  price: number;
  store: Store;
  /** `null` = oferta online. */
  branch: Branch | null;
  scopeLabel: string;
}

/** Oferta como la ve el operador, publicada u oculta, con nombres en lugar de identificadores. */
export interface AdminOfferView extends Offer {
  storeName: string;
  scopeLabel: string;
  /** `null` = publicada. */
  hiddenReason: HiddenReason | null;
  /** «Publicada» o el motivo por el que está oculta. */
  statusLabel: string;
}

type Lookup = Pick<CatalogData, 'stores' | 'branches'>;

/** Sucursal de una oferta física, solo si pertenece a su misma tienda. */
function findBranch(offer: Offer, data: Lookup): Branch | undefined {
  return data.branches.find((b) => b.id === offer.branchId && b.storeId === offer.storeId);
}

/** Texto del ámbito de una oferta. Sin sucursal es online, y nunca se atribuye a una. */
export function scopeLabel(branch: Pick<Branch, 'name' | 'commune'> | null): string {
  return branch ? `${branch.name} (${branch.commune})` : 'Online';
}

/** Aplica las reglas de publicación: devuelve la oferta resuelta o el motivo por el que se oculta. */
function resolveOffer(offer: Offer, data: Lookup): PublishedOffer | HiddenReason {
  const { price, availability, matchStatus } = offer;
  if (matchStatus === 'pending') return 'asociacion-pendiente';
  if (matchStatus === 'rejected') return 'asociacion-rechazada';

  const store = data.stores.find((s) => s.id === offer.storeId);
  if (!store) return 'tienda-inexistente';
  const branch = offer.branchId === null ? null : findBranch(offer, data);
  if (branch === undefined) return 'sucursal-inexistente';
  if (branch === null && !store.sellsOnline) return 'sin-venta-online';

  if (price === null || !Number.isSafeInteger(price) || price <= 0) return 'sin-datos';
  if (availability === 'out_of_stock') return 'agotado';
  return { ...offer, price, store, branch, scopeLabel: scopeLabel(branch) };
}

/** Devuelve el motivo por el que una oferta no se publica, o `null` si es publicable. */
export function hiddenReason(offer: Offer, data: Lookup): HiddenReason | null {
  const resolved = resolveOffer(offer, data);
  return typeof resolved === 'string' ? resolved : null;
}

/** Busca una oferta publicada; `undefined` si está oculta o no existe. */
export function findPublishedOffer(data: CatalogData, offerId: string): PublishedOffer | undefined {
  const offer = data.offers.find((o) => o.id === offerId);
  const resolved = offer && resolveOffer(offer, data);
  return typeof resolved === 'string' ? undefined : resolved;
}

/** Ofertas publicables de un producto, ordenadas por precio ascendente. */
export function publishableOffers(data: CatalogData, productId: string): PublishedOffer[] {
  return data.offers
    .filter((o) => o.productId === productId)
    .map((o) => resolveOffer(o, data))
    .filter((o) => typeof o !== 'string')
    .sort((a, b) => a.price - b.price);
}

export function visibleProducts(data: CatalogData): Product[] {
  return data.products.filter((p) => publishableOffers(data, p.id).length > 0);
}

/** Nombre de una tienda para el operador. Si fue eliminada, solo se conserva su identificador. */
export function storeName(data: Lookup, storeId: string): string {
  return data.stores.find((s) => s.id === storeId)?.name ?? `${storeId} (eliminada)`;
}

/** Todas las ofertas, publicadas y ocultas, para la vista del operador. */
export function adminOffers(data: CatalogData): AdminOfferView[] {
  return data.offers.map((offer) => {
    const reason = hiddenReason(offer, data);
    const branch = offer.branchId === null ? null : findBranch(offer, data);
    return {
      ...offer,
      storeName: storeName(data, offer.storeId),
      scopeLabel: branch === undefined ? 'Sucursal eliminada' : scopeLabel(branch),
      hiddenReason: reason,
      statusLabel: reason ? HIDDEN_REASON_LABEL[reason] : 'Publicada',
    };
  });
}
