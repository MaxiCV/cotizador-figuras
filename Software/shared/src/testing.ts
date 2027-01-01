/**
 * Lo que debe responder la API con los datos de ejemplo, calculado en memoria. Solo para pruebas: las de la API
 * comprueban que PostgreSQL responda lo mismo, y las del sitio lo ponen en el lugar del servidor.
 */
import type { CatalogEntry, CatalogOptions, CatalogPage, OfferDetail, OfferHistory, ProductDetail, Reference } from './api.ts';
import { createSeedData, idFromName } from './data/seed.ts';
import { dropUnknownFilters, isSortOrder, searchTerms, searchText, type CatalogFilters, type SortOrder } from './domain/filters.ts';
import { offerHistory } from './domain/history.ts';
import { findPublishedOffer, publishableOffers, visibleProducts } from './domain/publication.ts';
import type { CatalogData } from './types.ts';

const reference = (name: string): Reference => ({ id: idFromName(name), name });
const utc = (date: string) => new Date(date).toISOString();

/** El orden de JavaScript es estable: los empates conservan el del catálogo. */
const COMPARE: Record<SortOrder, (a: CatalogEntry, b: CatalogEntry) => number> = {
  relevancia: () => 0,
  'precio-asc': (a, b) => a.lowestPrice - b.lowestPrice,
  'precio-desc': (a, b) => b.lowestPrice - a.lowestPrice,
  nombre: (a, b) => a.name.localeCompare(b.name, 'es'),
};

/** Aplica búsqueda, filtros y orden sobre los productos con ofertas publicadas. */
export function searchExample(data: CatalogData, filters: CatalogFilters): CatalogEntry[] {
  const entries: CatalogEntry[] = [];
  for (const product of data.products) {
    const offers = publishableOffers(data, product.id).filter((o) => !filters.store || o.storeId === filters.store);
    if (offers.length === 0) continue;
    const text = searchText(product);
    const lowestPrice = offers[0].price; // Vienen ordenadas de menor a mayor precio.
    if (!searchTerms(filters.q).every((term) => text.includes(term))) continue;
    if (filters.type && idFromName(product.type) !== filters.type) continue;
    if (filters.brand && product.brand !== filters.brand) continue;
    if (filters.franchise && product.franchise !== filters.franchise) continue;
    if (filters.minPrice !== null && lowestPrice < filters.minPrice) continue;
    if (filters.maxPrice !== null && lowestPrice > filters.maxPrice) continue;
    entries.push({
      id: product.id,
      name: product.name,
      line: reference(product.line),
      brand: product.brand,
      franchise: product.franchise,
      lowestPrice,
      offerCount: offers.length,
      storeCount: new Set(offers.map((o) => o.storeId)).size,
    });
  }
  return entries.sort(COMPARE[filters.sort]);
}

/** Opciones de los filtros, calculadas solo con los productos visibles. */
export function exampleOptions(data: CatalogData): CatalogOptions {
  const visible = visibleProducts(data);
  const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'es'));
  return {
    types: unique(visible.map((p) => p.type)).map(reference),
    brands: unique(visible.map((p) => p.brand)),
    franchises: unique(visible.map((p) => p.franchise)),
    stores: data.stores.map(({ id, name }) => ({ id, name })),
  };
}

function catalogPage(data: CatalogData, params: URLSearchParams): CatalogPage {
  const text = (name: string) => params.get(name) ?? '';
  const number = (name: string) => (params.has(name) ? Number(params.get(name)) : null);
  const sort = text('sort');
  const filters = exampleOptions(data);
  const search: CatalogFilters = {
    q: text('q'),
    type: text('type'),
    brand: text('brand'),
    franchise: text('franchise'),
    store: text('store'),
    minPrice: number('minPrice'),
    maxPrice: number('maxPrice'),
    sort: isSortOrder(sort) ? sort : 'relevancia',
  };
  const found = searchExample(data, dropUnknownFilters(search, filters));
  const page = number('page') ?? 1;
  const pageSize = number('pageSize') ?? 24;
  return { products: found.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: found.length, filters };
}

function productDetail(data: CatalogData, id: string): ProductDetail | undefined {
  const product = data.products.find((p) => p.id === id);
  if (!product) return undefined;
  const { line, type, scale = null, edition = null } = product;
  return { ...product, line: reference(line), type: reference(type), scale, edition };
}

const offersOf = (data: CatalogData, productId: string): OfferDetail[] =>
  publishableOffers(data, productId).map(({ id, store, branch, price, availability, seller, shippingInfo, url, observedAt }) => ({
    id,
    store: { id: store.id, name: store.name, kind: store.kind },
    branch: branch && { id: branch.id, name: branch.name, commune: branch.commune },
    price,
    availability,
    seller: seller ?? null,
    shippingInfo: shippingInfo ?? null,
    url,
    observedAt: utc(observedAt),
  }));

const historyOf = (data: CatalogData, offerId: string): OfferHistory => ({
  offerId,
  observations: offerHistory(data, offerId).map(({ observedAt, price }) => ({ observedAt: utc(observedAt), price })),
});

export interface ExampleAnswer {
  status: number;
  body: unknown;
}

/** Responde una consulta pública bien formada. `path` va sin `/api/v1`. */
export function exampleAnswer(path: string, data: CatalogData = createSeedData()): ExampleAnswer {
  const { pathname, searchParams } = new URL(path, 'http://ejemplo');
  const [resource, id = '', part] = pathname.slice(1).split('/').map(decodeURIComponent);
  const answer = (body: unknown): ExampleAnswer => ({ status: 200, body });
  const found = (exists: boolean, message: string, body: () => unknown): ExampleAnswer =>
    exists ? answer(body()) : { status: 404, body: { error: { code: 'no-encontrado', message } } };
  const product = () => productDetail(data, id);

  switch ([resource, id && ':id', part].filter(Boolean).join('/')) {
    case 'products':
      return answer(catalogPage(data, searchParams));
    case 'products/:id':
      return found(Boolean(product()), 'Ese producto ya no está en el catálogo.', product);
    case 'products/:id/offers':
      return found(Boolean(product()), 'Ese producto ya no está en el catálogo.', () => ({ offers: offersOf(data, id) }));
    case 'offers/:id/history':
      return found(Boolean(findPublishedOffer(data, id)), 'Esa oferta ya no está en el catálogo.', () => historyOf(data, id));
    case 'stores':
      return answer({ stores: data.stores });
    case 'stores/:id/branches':
      return found(data.stores.some((s) => s.id === id), 'Esa tienda ya no está registrada.', () => ({
        branches: data.branches.filter((b) => b.storeId === id),
      }));
    default:
      throw new Error(`La API de ejemplo no responde a ${path}.`);
  }
}
