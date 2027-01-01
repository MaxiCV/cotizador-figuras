import type { CatalogOptions } from '../api.ts';
import type { Product } from '../types.ts';

export const SORT_ORDERS = ['relevancia', 'precio-asc', 'precio-desc', 'nombre'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export function isSortOrder(value: string): value is SortOrder {
  return (SORT_ORDERS as readonly string[]).includes(value);
}

export interface CatalogFilters {
  q: string;
  /** Identificador del tipo de producto. */
  type: string;
  brand: string;
  franchise: string;
  store: string;
  minPrice: number | null;
  maxPrice: number | null;
  sort: SortOrder;
}

export const EMPTY_FILTERS: CatalogFilters = {
  q: '',
  type: '',
  brand: '',
  franchise: '',
  store: '',
  minPrice: null,
  maxPrice: null,
  sort: 'relevancia',
};

/** Normaliza texto para búsquedas sin distinguir mayúsculas ni tildes. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Texto en el que se busca un producto, ya normalizado. La base de datos guarda este mismo texto. */
export function searchText(product: Product): string {
  const { name, brand, franchise, model, line, edition, scale } = product;
  return normalize([name, brand, franchise, model, line, edition ?? '', scale ?? ''].join(' '));
}

/** Términos de una búsqueda, ya normalizados. Un producto debe contenerlos todos. */
export function searchTerms(q: string): string[] {
  return normalize(q).split(/\s+/).filter(Boolean);
}

/** Convierte parámetros de URL en filtros (permite compartir y volver atrás). */
export function filtersFromParams(params: URLSearchParams): CatalogFilters {
  const num = (key: string) => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), Number.MAX_SAFE_INTEGER) : null;
  };
  const sort = params.get('orden') ?? '';
  return {
    q: params.get('q') ?? '',
    type: params.get('tipo') ?? '',
    brand: params.get('marca') ?? '',
    franchise: params.get('franquicia') ?? '',
    store: params.get('tienda') ?? '',
    minPrice: num('min'),
    maxPrice: num('max'),
    sort: isSortOrder(sort) ? sort : 'relevancia',
  };
}

/** Página de resultados que pide la URL, desde 1. */
export function pageFromParams(params: URLSearchParams): number {
  const page = Number(params.get('pagina'));
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

/**
 * Descarta los filtros que ya no son una opción, como la tienda de un enlace antiguo que después se eliminó.
 * Si se aplicaran, la página diría «Todas» y no mostraría ningún producto.
 */
export function dropUnknownFilters<T extends CatalogFilters>(filters: T, options: CatalogOptions): T {
  const known = (value: string, values: string[]) => (values.includes(value) ? value : '');
  return {
    ...filters,
    type: known(filters.type, options.types.map((type) => type.id)),
    brand: known(filters.brand, options.brands),
    franchise: known(filters.franchise, options.franchises),
    store: known(filters.store, options.stores.map((store) => store.id)),
  };
}

export function filtersToParams(filters: CatalogFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.type) params.set('tipo', filters.type);
  if (filters.brand) params.set('marca', filters.brand);
  if (filters.franchise) params.set('franquicia', filters.franchise);
  if (filters.store) params.set('tienda', filters.store);
  if (filters.minPrice !== null) params.set('min', String(filters.minPrice));
  if (filters.maxPrice !== null) params.set('max', String(filters.maxPrice));
  if (filters.sort !== 'relevancia') params.set('orden', filters.sort);
  return params;
}
