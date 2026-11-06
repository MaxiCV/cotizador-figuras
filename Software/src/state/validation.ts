import type { CatalogData } from '../types';

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue => typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: RecordValue, keys: string[]) => keys.every((key) => typeof value[key] === 'string' && (value[key] as string).trim().length > 0);
const optionalStrings = (value: RecordValue, keys: string[]) => keys.every((key) => value[key] === undefined || typeof value[key] === 'string');
const date = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const price = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const url = (value: unknown) => {
  if (typeof value !== 'string') return false;
  try { return ['https:', 'http:'].includes(new URL(value).protocol); } catch { return false; }
};
const list = (value: unknown, valid: (item: RecordValue) => boolean, withId = true) => {
  if (!Array.isArray(value) || !value.every((item) => record(item) && (!withId || strings(item, ['id'])) && valid(item))) return false;
  return !withId || new Set(value.map((item) => item.id)).size === value.length;
};

/** La persistencia es entrada externa: un valor truncado o de otra versión no debe romper la aplicación. */
export function isCatalogData(value: unknown): value is CatalogData {
  if (!record(value)) return false;
  return list(value.stores, (s) => strings(s, ['name', 'description']) && url(s.website) && ['especializada', 'multitienda'].includes(String(s.kind)) && typeof s.sellsOnline === 'boolean')
    && list(value.branches, (b) => strings(b, ['storeId', 'name', 'address', 'commune', 'region', 'hours']))
    && list(value.products, (p) => strings(p, ['name', 'type', 'brand', 'franchise', 'model', 'description']) && ['LEGO', 'Gundam', 'Anime', 'Funko', 'Transformers'].includes(String(p.line)) && optionalStrings(p, ['scale', 'edition']))
    && list(value.offers, (o) => strings(o, ['productId', 'storeId', 'sourceTitle']) && (o.branchId === null || typeof o.branchId === 'string') && (o.price === null || price(o.price)) && url(o.url) && date(o.observedAt) && ['in_stock', 'out_of_stock', 'unknown'].includes(String(o.availability)) && ['confirmed', 'pending', 'rejected'].includes(String(o.matchStatus)) && optionalStrings(o, ['seller', 'shippingInfo']))
    && list(value.observations, (o) => strings(o, ['offerId']) && date(o.observedAt) && price(o.price), false)
    && list(value.runs, (r) => strings(r, ['storeId', 'message']) && date(r.startedAt) && date(r.finishedAt) && ['ok', 'parcial', 'fallida'].includes(String(r.status)) && Number.isSafeInteger(r.offersRead) && Number(r.offersRead) >= 0 && Number.isSafeInteger(r.errors) && Number(r.errors) >= 0);
}
