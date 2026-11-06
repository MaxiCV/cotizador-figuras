import type { Branch, CatalogData, Offer, Product, QuoteItem, Store } from '../types';
import { findBranch, findStore, isOfferPublishable } from './publication';

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return MIN_QUANTITY;
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(value)));
}

export interface QuoteLine {
  item: QuoteItem;
  offer: Offer;
  product: Product;
  store: Store | undefined;
  branch: Branch | undefined;
  /** Subtotal de la línea; 0 si la oferta ya no es publicable. */
  subtotal: number;
}

export interface QuoteGroup {
  store: Store;
  lines: QuoteLine[];
  subtotal: number;
}

export interface QuoteSummary {
  groups: QuoteGroup[];
  /** Líneas cuya oferta dejó de publicarse: no suman al total. */
  unavailable: QuoteLine[];
  total: number;
  units: number;
}

/**
 * Calcula subtotales por tienda y total general (referenciales, sin despacho).
 * Las ofertas que dejaron de ser publicables se separan y no suman.
 */
export function computeQuote(data: CatalogData, items: QuoteItem[]): QuoteSummary {
  const groups = new Map<string, QuoteGroup>();
  const unavailable: QuoteLine[] = [];
  let total = 0;
  let units = 0;

  for (const item of items) {
    const offer = data.offers.find((o) => o.id === item.offerId);
    if (!offer) continue;
    const product = data.products.find((p) => p.id === offer.productId);
    if (!product) continue;
    const store = findStore(data, offer.storeId);
    const branch = findBranch(data, offer.branchId);
    const quantity = clampQuantity(item.quantity);
    const line: QuoteLine = { item: { ...item, quantity }, offer, product, store, branch, subtotal: 0 };

    if (!store || !isOfferPublishable(offer, data)) {
      unavailable.push(line);
      continue;
    }
    line.subtotal = (offer.price ?? 0) * quantity;
    total += line.subtotal;
    units += quantity;

    const group = groups.get(store.id) ?? { store, lines: [], subtotal: 0 };
    group.lines.push(line);
    group.subtotal += line.subtotal;
    groups.set(store.id, group);
  }

  return {
    groups: [...groups.values()].sort((a, b) => a.store.name.localeCompare(b.store.name, 'es')),
    unavailable,
    total,
    units,
  };
}
