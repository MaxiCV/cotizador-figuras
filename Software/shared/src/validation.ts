import {
  AVAILABILITIES,
  MATCH_STATUSES,
  PRODUCT_LINES,
  PRODUCT_TYPES,
  RUN_STATUSES,
  STORE_KINDS,
  type Branch,
  type CatalogData,
  type Store,
} from './types.ts';

/** Respuesta de una validación o de un cambio: se acepta, o se rechaza con un motivo que se puede mostrar. */
export type Result = { ok: true } | { ok: false; error: string };

export const accepted: Result = { ok: true };
export const rejected = (error: string): Result => ({ ok: false, error });

/** Datos sin comprobar: vienen de un formulario o de lo guardado en el navegador. */
type Unchecked<T> = { [K in keyof T]?: unknown };
type RecordValue = Record<string, unknown>;

const record = (value: unknown): value is RecordValue =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const optionalText = (value: unknown) => value === undefined || typeof value === 'string';
const oneOf = (values: readonly string[], value: unknown) => typeof value === 'string' && values.includes(value);
const date = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const price = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const list = (value: unknown, valid: (item: RecordValue) => boolean) =>
  Array.isArray(value) && value.every((item) => record(item) && valid(item));
const listWithIds = (value: unknown, valid: (item: RecordValue) => boolean) => {
  if (!Array.isArray(value) || !list(value, (item) => text(item.id) && valid(item))) return false;
  return new Set(value.map((item) => item.id)).size === value.length;
};

/** Dirección web completa, con http o https. */
export function isValidHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false;
  try {
    return Boolean(new URL(value));
  } catch {
    return false;
  }
}

/*
 * Las reglas de tiendas y sucursales las aplican por igual los formularios y el cargador. Si un formulario
 * aceptara algo que el cargador rechaza, al recargar se descartaría todo el catálogo modificado.
 */

export function validateStore(store: Unchecked<Store>): Result {
  if (![store.name, store.description].every(text)) return rejected('Completa el nombre y la descripción.');
  if (!isValidHttpUrl(store.website)) {
    return rejected('Escribe una dirección web completa, por ejemplo https://ejemplo.cl.');
  }
  if (!oneOf(STORE_KINDS, store.kind) || typeof store.sellsOnline !== 'boolean') {
    return rejected('Indica el tipo de tienda y si vende online.');
  }
  return accepted;
}

export function validateBranch(branch: Unchecked<Branch>): Result {
  const { storeId, name, address, commune, region, hours } = branch;
  return [storeId, name, address, commune, region, hours].every(text)
    ? accepted
    : rejected('Completa todos los campos y selecciona una tienda registrada.');
}

/** La persistencia es entrada externa: un valor truncado o de otra versión no debe romper la aplicación. */
export function isCatalogData(value: unknown): value is CatalogData {
  if (!record(value)) return false;
  return (
    listWithIds(value.stores, (s) => validateStore(s).ok) &&
    listWithIds(value.branches, (b) => validateBranch(b).ok) &&
    listWithIds(
      value.products,
      (p) =>
        [p.name, p.brand, p.franchise, p.model, p.description].every(text) &&
        oneOf(PRODUCT_LINES, p.line) &&
        oneOf(PRODUCT_TYPES, p.type) &&
        [p.scale, p.edition].every(optionalText),
    ) &&
    listWithIds(
      value.offers,
      (o) =>
        [o.productId, o.storeId, o.sourceTitle].every(text) &&
        (o.branchId === null || typeof o.branchId === 'string') &&
        (o.price === null || price(o.price)) &&
        isValidHttpUrl(o.url) &&
        date(o.observedAt) &&
        oneOf(AVAILABILITIES, o.availability) &&
        oneOf(MATCH_STATUSES, o.matchStatus) &&
        [o.seller, o.shippingInfo].every(optionalText),
    ) &&
    list(value.observations, (o) => text(o.offerId) && date(o.observedAt) && price(o.price)) &&
    listWithIds(
      value.runs,
      (r) =>
        [r.storeId, r.message].every(text) &&
        [r.startedAt, r.finishedAt].every(date) &&
        oneOf(RUN_STATUSES, r.status) &&
        [r.offersRead, r.errors].every(count),
    )
  );
}
