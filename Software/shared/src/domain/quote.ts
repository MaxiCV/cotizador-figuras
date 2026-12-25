import type { CatalogData, Product, QuoteItem, Store } from '../types.ts';
import { findPublishedOffer, type PublishedOffer } from './publication.ts';

/**
 * Reglas de la lista de cotización: qué cantidades valen, qué ofertas pueden entrar, qué cuenta como
 * unidad y qué pasa con una oferta que ya no está. El reductor, el guardado y las pantallas solo le preguntan.
 */

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return MIN_QUANTITY;
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(value)));
}

/** Unidades de una oferta en la lista; 0 si no está. */
export function quantityOf(items: QuoteItem[], offerId: string): number {
  return items.find((i) => i.offerId === offerId)?.quantity ?? 0;
}

/**
 * Qué ocurrió al agregar una oferta:
 * - `added`: se sumó una unidad.
 * - `capped`: ya estaba en el máximo y la lista no cambió.
 * - `unavailable`: la oferta no existe o no está publicada, y la lista no cambió.
 */
export type AddResult = 'added' | 'capped' | 'unavailable';

/** Agrega una unidad de una oferta publicada. */
export function addOffer(data: CatalogData, items: QuoteItem[], offerId: string): { items: QuoteItem[]; result: AddResult } {
  if (!findPublishedOffer(data, offerId)) return { items, result: 'unavailable' };
  const current = quantityOf(items, offerId);
  if (current >= MAX_QUANTITY) return { items, result: 'capped' };
  if (current > 0) return { items: setQuantity(items, offerId, current + 1), result: 'added' };
  return { items: [...items, { offerId, quantity: MIN_QUANTITY }], result: 'added' };
}

export function setQuantity(items: QuoteItem[], offerId: string, quantity: number): QuoteItem[] {
  return items.map((i) => (i.offerId === offerId ? { ...i, quantity: clampQuantity(quantity) } : i));
}

export function removeOffer(items: QuoteItem[], offerId: string): QuoteItem[] {
  return items.filter((i) => i.offerId !== offerId);
}

/**
 * Convierte lo guardado, que es entrada externa, en una lista válida: descarta solo las líneas mal formadas.
 * No comprueba que las ofertas existan, porque la lista puede cargarse antes que el catálogo;
 * de eso se ocupa `computeQuote`.
 */
export function normalizeQuote(value: unknown): QuoteItem[] {
  if (!Array.isArray(value)) return [];
  const byOffer = new Map<string, QuoteItem>();
  for (const item of value as (Partial<QuoteItem> | null)[]) {
    const offerId = item?.offerId;
    const quantity = item?.quantity;
    if (typeof offerId !== 'string' || !offerId || typeof quantity !== 'number' || !Number.isFinite(quantity)) continue;
    if (!byOffer.has(offerId)) byOffer.set(offerId, { offerId, quantity: clampQuantity(quantity) });
  }
  return [...byOffer.values()];
}

/** Línea que suma al total. */
export interface QuoteLine {
  item: QuoteItem;
  offer: PublishedOffer;
  product: Product;
  subtotal: number;
}

/** Línea que no suma: su oferta dejó de publicarse o ya no existe en el catálogo. */
export interface UnavailableLine {
  item: QuoteItem;
  /** Falta si el catálogo ya no conoce la oferta. */
  product: Product | undefined;
  store: Store | undefined;
}

export interface QuoteGroup {
  store: Store;
  lines: QuoteLine[];
  subtotal: number;
}

export interface QuoteSummary {
  groups: QuoteGroup[];
  unavailable: UnavailableLine[];
  total: number;
  /** Unidades que suman al total; no incluye las líneas no disponibles. */
  units: number;
}

/** Lo que aún se sabe de una oferta retirada: el producto y la tienda, nunca el motivo. */
function unavailableLine(data: CatalogData, item: QuoteItem): UnavailableLine {
  const offer = data.offers.find((o) => o.id === item.offerId);
  return {
    item,
    product: offer && data.products.find((p) => p.id === offer.productId),
    store: offer && data.stores.find((s) => s.id === offer.storeId),
  };
}

/**
 * Calcula subtotales por tienda y total general (referenciales, sin despacho).
 * Cada línea de la lista aparece en el resultado: las que no pueden sumar van a `unavailable`, ninguna se omite.
 */
export function computeQuote(data: CatalogData, items: QuoteItem[]): QuoteSummary {
  const groups = new Map<string, QuoteGroup>();
  const unavailable: UnavailableLine[] = [];
  let total = 0;
  let units = 0;

  for (const item of items) {
    const offer = findPublishedOffer(data, item.offerId);
    const product = offer && data.products.find((p) => p.id === offer.productId);
    if (!offer || !product) {
      unavailable.push(unavailableLine(data, item));
      continue;
    }
    const quantity = clampQuantity(item.quantity);
    const subtotal = offer.price * quantity;
    total += subtotal;
    units += quantity;

    const group = groups.get(offer.store.id) ?? { store: offer.store, lines: [], subtotal: 0 };
    group.lines.push({ item: { ...item, quantity }, offer, product, subtotal });
    group.subtotal += subtotal;
    groups.set(offer.store.id, group);
  }

  return {
    groups: [...groups.values()].sort((a, b) => a.store.name.localeCompare(b.store.name, 'es')),
    unavailable,
    total,
    units,
  };
}
