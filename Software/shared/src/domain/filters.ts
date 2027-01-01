import type { CatalogData, Product, Store } from '../types.ts';
import { publishableOffers, visibleProducts, type PublishedOffer } from './publication.ts';

export const SORT_ORDERS = ['relevancia', 'precio-asc', 'precio-desc', 'nombre'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export function isSortOrder(value: string): value is SortOrder {
  return (SORT_ORDERS as readonly string[]).includes(value);
}

export interface CatalogFilters {
  q: string;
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

export interface ProductSummary {
  product: Product;
  offers: PublishedOffer[];
  lowest: number;
  storeCount: number;
}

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

function matchesQuery(product: Product, q: string): boolean {
  const haystack = searchText(product);
  return searchTerms(q).every((term) => haystack.includes(term));
}

/** Aplica búsqueda, filtros y orden sobre los productos visibles. */
export function filterProducts(data: CatalogData, filters: CatalogFilters): ProductSummary[] {
  const summaries: ProductSummary[] = [];
  for (const product of data.products) {
    let offers = publishableOffers(data, product.id);
    if (offers.length === 0) continue; // producto oculto
    if (filters.store) offers = offers.filter((o) => o.storeId === filters.store);
    if (offers.length === 0) continue;
    if (filters.type && product.type !== filters.type) continue;
    if (filters.brand && product.brand !== filters.brand) continue;
    if (filters.franchise && product.franchise !== filters.franchise) continue;
    if (!matchesQuery(product, filters.q)) continue;
    const lowest = offers[0].price; // Vienen ordenadas de menor a mayor precio.
    if (filters.minPrice !== null && lowest < filters.minPrice) continue;
    if (filters.maxPrice !== null && lowest > filters.maxPrice) continue;
    summaries.push({
      product,
      offers,
      lowest,
      storeCount: new Set(offers.map((o) => o.storeId)).size,
    });
  }

  switch (filters.sort) {
    case 'precio-asc':
      summaries.sort((a, b) => a.lowest - b.lowest);
      break;
    case 'precio-desc':
      summaries.sort((a, b) => b.lowest - a.lowest);
      break;
    case 'nombre':
      summaries.sort((a, b) => a.product.name.localeCompare(b.product.name, 'es'));
      break;
    default:
      break;
  }
  return summaries;
}

export interface Facets {
  types: string[];
  brands: string[];
  franchises: string[];
}

/** Opciones de filtro calculadas solo con productos visibles. */
export function buildFacets(data: CatalogData): Facets {
  const visible = visibleProducts(data);
  const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'es'));
  return {
    types: unique(visible.map((p) => p.type)),
    brands: unique(visible.map((p) => p.brand)),
    franchises: unique(visible.map((p) => p.franchise)),
  };
}

/** Convierte parámetros de URL en filtros (permite compartir y volver atrás). */
export function filtersFromParams(params: URLSearchParams): CatalogFilters {
  const num = (key: string) => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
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

/**
 * Descarta los filtros que ya no son una opción, como la tienda de un enlace antiguo que después se eliminó.
 * Si se aplicaran, la página diría «Todas» y no mostraría ningún producto.
 */
export function dropUnknownFilters<T extends CatalogFilters>(filters: T, facets: Facets, stores: Pick<Store, 'id'>[]): T {
  const known = (value: string, options: string[]) => (options.includes(value) ? value : '');
  return {
    ...filters,
    type: known(filters.type, facets.types),
    brand: known(filters.brand, facets.brands),
    franchise: known(filters.franchise, facets.franchises),
    store: known(filters.store, stores.map((s) => s.id)),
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
