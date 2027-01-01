import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSeededDatabase, type TestDatabase } from '@cotizador/db/testing';
import type { CatalogPage } from '@cotizador/shared/api';
import { createSeedData } from '@cotizador/shared/data/seed';
import {
  buildFacets,
  EMPTY_FILTERS,
  filterProducts,
  normalize,
  SORT_ORDERS,
  type CatalogFilters,
} from '@cotizador/shared/domain/filters';
import { startApp, type RunningApp } from './start-app.ts';

const data = createSeedData();
const facets = buildFacets(data);
/** Los datos de ejemplo identifican líneas y tipos por su nombre; la base, por este identificador. */
const reference = (name: string) => ({ id: normalize(name).replace(/[^a-z0-9]+/g, '-'), name });

let db: TestDatabase;
let api: RunningApp;
beforeAll(async () => {
  db = await createSeededDatabase();
  api = await startApp(db.url);
});
afterAll(async () => {
  await api?.app.close();
  await db?.drop();
});

/** Hace la búsqueda por HTTP. Omite los filtros vacíos, como hará el sitio. */
async function search(params: Record<string, string | number | null>) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (value !== '' && value !== null) query.set(name, String(value));
  const { status, body } = await api.request<CatalogPage>(`/products?${query}`);
  expect(status, query.toString()).toBe(200);
  return body;
}

/** Lo que muestra hoy el prototipo con los mismos filtros. */
const prototype = (filters: CatalogFilters) =>
  filterProducts(data, filters).map(({ product, offers, lowest, storeCount }) => ({
    id: product.id,
    name: product.name,
    line: reference(product.line),
    brand: product.brand,
    franchise: product.franchise,
    lowestPrice: lowest,
    offerCount: offers.length,
    storeCount,
  }));

async function expectSameAsPrototype(changes: Partial<CatalogFilters>) {
  const filters = { ...EMPTY_FILTERS, ...changes };
  const type = filters.type && reference(filters.type).id;
  const { products, total } = await search({ ...filters, type, pageSize: 100 });
  expect({ products, total }, JSON.stringify(changes)).toEqual({
    products: prototype(filters),
    total: prototype(filters).length,
  });
}

describe('Búsqueda en el catálogo', () => {
  it('sin filtros entrega el catálogo publicado, con sus opciones', async () => {
    const page = await search({});
    expect(page).toEqual({
      products: prototype(EMPTY_FILTERS),
      page: 1,
      pageSize: 24,
      total: 14,
      filters: {
        types: facets.types.map(reference),
        brands: facets.brands,
        franchises: facets.franchises,
        stores: data.stores.map(({ id, name }) => ({ id, name })),
      },
    });
  });

  it('busca y filtra por tipo igual que el prototipo', async () => {
    const searches = ['', 'halcon', 'HALCÓN  milenario', 'rx-78-2', '1/144 gundam', 'grogu flocked', 'pop!', 'zzz'];
    for (const q of searches) for (const type of ['', ...facets.types]) await expectSameAsPrototype({ q, type });
  });

  it('filtra por marca y franquicia igual que el prototipo', async () => {
    for (const brand of facets.brands) await expectSameAsPrototype({ brand });
    for (const franchise of facets.franchises) await expectSameAsPrototype({ franchise });
    await expectSameAsPrototype({ brand: 'Funko', franchise: 'Star Wars' });
  });

  it('combina tienda, precio y orden igual que el prototipo', async () => {
    const ranges = [[null, null], [20_000, null], [null, 50_000], [13_990, 54_990], [50_000, 20_000], [0, 0]] as const;
    for (const store of ['', ...data.stores.map((s) => s.id)]) {
      for (const sort of SORT_ORDERS) {
        for (const [minPrice, maxPrice] of ranges) await expectSameAsPrototype({ store, sort, minPrice, maxPrice });
      }
    }
  });

  it('trata % y _ como texto, no como comodines', async () => {
    for (const q of ['%', '_', '100%', 'r_-78', '\\']) await expectSameAsPrototype({ q });
  });

  it('ignora los filtros que ya no son una opción', async () => {
    const all = await search({});
    const old = { type: 'Model kit', brand: 'Hot Wheels', franchise: 'Inexistente', store: 'cerrada' };
    expect(await search(old)).toEqual(all);
    expect((await search({ ...old, store: 'mirax' })).total).toBe(prototype({ ...EMPTY_FILTERS, store: 'mirax' }).length);
  });

  it('reparte los resultados en páginas sin repetir ni perder productos', async () => {
    const pages = [];
    for (const page of [1, 2, 3]) pages.push(await search({ page, pageSize: 5, sort: 'precio-asc' }));
    expect(pages.map((p) => p.products.length)).toEqual([5, 5, 4]);
    expect(pages.flatMap((p) => p.products)).toEqual(prototype({ ...EMPTY_FILTERS, sort: 'precio-asc' }));
  });

  it('después de la última página entrega una lista vacía y el total correcto', async () => {
    for (const page of [4, Number.MAX_SAFE_INTEGER]) {
      expect(await search({ page, pageSize: 5 })).toMatchObject({ products: [], page, total: 14 });
    }
  });

  it('acepta precios mayores que los que admite la base', async () => {
    expect((await search({ maxPrice: 9_999_999_999 })).total).toBe(14);
    expect((await search({ minPrice: 9_999_999_999 })).total).toBe(0);
  });

  it.each([
    'page=0', 'page=-1', 'page=1.5', 'page=dos', 'pageSize=0', 'pageSize=101', 'minPrice=abc', 'minPrice=-5',
    'maxPrice=1e3', 'maxPrice=99999999999999999999', 'sort=barato', 'q=a&q=b', 'q=%00',
  ])('responde 400 ante %s', async (query) => {
    expect(await api.request(`/products?${query}`)).toEqual({
      status: 400,
      body: { error: { code: 'solicitud-invalida', message: expect.any(String) } },
    });
  });
});

describe('Ficha de un producto', () => {
  it('entrega todos sus datos, también los de un producto sin ofertas publicadas', async () => {
    for (const { line, type, scale = null, edition = null, ...product } of data.products) {
      expect(await api.request(`/products/${product.id}`)).toEqual({
        status: 200,
        body: { ...product, line: reference(line), type: reference(type), scale, edition },
      });
    }
  });

  it('responde 404 si no existe', async () => {
    expect(await api.request('/products/no-existe')).toEqual({
      status: 404,
      body: { error: { code: 'no-encontrado', message: 'Ese producto ya no está en el catálogo.' } },
    });
  });
});
