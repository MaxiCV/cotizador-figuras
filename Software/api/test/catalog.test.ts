import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSeededDatabase, type TestDatabase } from '@cotizador/db/testing';
import type { CatalogPage } from '@cotizador/shared/api';
import { createSeedData } from '@cotizador/shared/data/seed';
import { SORT_ORDERS } from '@cotizador/shared/domain/filters';
import { exampleAnswer, exampleOptions } from '@cotizador/shared/testing';
import { startApp, type RunningApp } from './start-app.ts';

const data = createSeedData();
const options = exampleOptions(data);
const types = options.types.map((type) => type.id);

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

type Params = Record<string, string | number | null>;

/** Dirección de una búsqueda. Omite los filtros vacíos, como el sitio. */
function searchPath(params: Params): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (value !== '' && value !== null) query.set(name, String(value));
  return `/products?${query}`;
}

async function search(params: Params) {
  const { status, body } = await api.request<CatalogPage>(searchPath(params));
  expect(status, searchPath(params)).toBe(200);
  return body;
}

/** Comprueba la respuesta completa contra las reglas del catálogo aplicadas en memoria. */
async function expectSameAsExample(path: string) {
  expect(await api.request(path), path).toEqual(exampleAnswer(path));
}

describe('Búsqueda en el catálogo', () => {
  it('sin filtros entrega el catálogo publicado, con sus opciones', async () => {
    await expectSameAsExample('/products');
    expect(await search({})).toMatchObject({ page: 1, pageSize: 24, total: 14, filters: options });
  });

  it('busca y filtra por tipo', async () => {
    const searches = ['', 'halcon', 'HALCÓN  milenario', 'rx-78-2', '1/144 gundam', 'grogu flocked', 'pop!', 'zzz'];
    for (const q of searches) for (const type of ['', ...types]) await expectSameAsExample(searchPath({ q, type }));
  });

  it('filtra por marca y franquicia', async () => {
    for (const brand of options.brands) await expectSameAsExample(searchPath({ brand }));
    for (const franchise of options.franchises) await expectSameAsExample(searchPath({ franchise }));
    await expectSameAsExample(searchPath({ brand: 'Funko', franchise: 'Star Wars' }));
  });

  it('combina tienda, precio y orden', async () => {
    const ranges = [[null, null], [20_000, null], [null, 50_000], [13_990, 54_990], [50_000, 20_000], [0, 0]] as const;
    for (const store of ['', ...data.stores.map((s) => s.id)]) {
      for (const sort of SORT_ORDERS) {
        for (const [minPrice, maxPrice] of ranges) await expectSameAsExample(searchPath({ store, sort, minPrice, maxPrice }));
      }
    }
  });

  it('trata % y _ como texto, no como comodines', async () => {
    for (const q of ['%', '_', '100%', 'r_-78', '\\']) await expectSameAsExample(searchPath({ q }));
  });

  it('ignora los filtros que ya no son una opción', async () => {
    const all = await search({});
    const old = { type: 'Model kit', brand: 'Hot Wheels', franchise: 'Inexistente', store: 'cerrada' };
    expect(await search(old)).toEqual(all);
    expect(await search({ ...old, store: 'mirax' })).toEqual(await search({ store: 'mirax' }));
    await expectSameAsExample(searchPath({ ...old, store: 'mirax' }));
  });

  it('reparte los resultados en páginas sin repetir ni perder productos', async () => {
    const pages = [];
    for (const page of [1, 2, 3]) {
      await expectSameAsExample(searchPath({ page, pageSize: 5, sort: 'precio-asc' }));
      pages.push(await search({ page, pageSize: 5, sort: 'precio-asc' }));
    }
    expect(pages.map((p) => p.products.length)).toEqual([5, 5, 4]);
    expect(pages.flatMap((p) => p.products)).toEqual((await search({ sort: 'precio-asc' })).products);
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
    for (const { id } of data.products) await expectSameAsExample(`/products/${id}`);
  });

  it('responde 404 si no existe', async () => {
    expect(await api.request('/products/no-existe')).toEqual({
      status: 404,
      body: { error: { code: 'no-encontrado', message: 'Ese producto ya no está en el catálogo.' } },
    });
  });
});
