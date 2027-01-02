import { describe, expect, it } from 'vitest';
import { collectSource } from '../src/application/collect-source.ts';
import { AccessDeniedError, PageError, type SourceAdapter } from '../src/application/ports.ts';
import type { Listing, SourceOffer } from '../src/domain/listing.ts';
import { createFakeClock } from './fake-clock.ts';

const listing = (publicationId: string): Listing => ({
  publicationId,
  title: `Figura ${publicationId}`,
  price: 42990,
  url: `https://tienda.cl/${publicationId}`,
  ean: null,
  reference: null,
  soldOut: false,
  description: null,
});

const offer = ({ publicationId, title, price, url }: Listing): SourceOffer => ({
  publicationId,
  branchName: null,
  seller: null,
  title,
  price,
  availability: 'in_stock',
  url,
  shippingInfo: null,
});

const broken = (url: string) => new PageError(url, 'respondió 500.');
const denied = (url: string) => new AccessDeniedError(url, 'la tienda rechazó el acceso (403).');

/**
 * Tienda de prueba. `listings` trae lo que publica cada listado; un error en esa lista corta el recorrido ahí.
 * `failures` indica qué fichas no se pueden leer. Cada página demora un segundo y queda anotada en `opened`.
 */
function createStore(listings: Record<string, (string | Error)[]>, failures: Record<string, Error> = {}) {
  const clock = createFakeClock();
  const opened: string[] = [];
  const adapter: SourceAdapter = {
    source: 'tienda',
    async *scan(path) {
      opened.push(path);
      await clock.sleep(1000);
      for (const item of listings[path]) {
        if (item instanceof Error) throw item;
        yield listing(item);
      }
    },
    async read(item) {
      opened.push(item.publicationId);
      await clock.sleep(1000);
      if (failures[item.publicationId]) throw failures[item.publicationId];
      return [offer(item), { ...offer(item), branchName: 'Sucursal Centro', availability: 'out_of_stock' }];
    },
  };
  const collect = (limit?: number) => collectSource(adapter, clock, { route: Object.keys(listings), limit });
  return { collect, opened };
}

describe('Recorrido de una tienda', () => {
  it('entrega las publicaciones y sus ofertas, con la hora en que leyó cada ficha', async () => {
    const result = await createStore({ '/rg': ['1', '2'] }).collect();
    expect(result).toMatchObject({
      source: 'tienda',
      status: 'ok',
      errors: [],
      startedAt: '2027-01-01T12:00:00.000Z',
      finishedAt: '2027-01-01T12:00:03.000Z',
    });
    expect(result.listings).toEqual([listing('1'), listing('2')]);
    expect(result.offers.map((o) => [o.publicationId, o.branchName, o.observedAt])).toEqual([
      ['1', null, '2027-01-01T12:00:02.000Z'],
      ['1', 'Sucursal Centro', '2027-01-01T12:00:02.000Z'],
      ['2', null, '2027-01-01T12:00:03.000Z'],
      ['2', 'Sucursal Centro', '2027-01-01T12:00:03.000Z'],
    ]);
  });

  it('lee una sola vez una publicación que está en varios listados', async () => {
    const { collect, opened } = createStore({ '/rg': ['1', '2'], '/gundam': ['2', '3'] });
    expect((await collect()).listings.map((l) => l.publicationId)).toEqual(['1', '2', '3']);
    expect(opened).toEqual(['/rg', '/gundam', '1', '2', '3']);
  });

  it('con un límite abre solo esa cantidad de fichas', async () => {
    const { collect, opened } = createStore({ '/rg': ['1', '2', '3'] });
    const result = await collect(1);
    expect(opened).toEqual(['/rg', '1']);
    expect(result.listings).toHaveLength(3);
    expect(result.status).toBe('ok');
  });
});

describe('Páginas que fallan', () => {
  it('una ficha no impide leer las demás', async () => {
    const { collect } = createStore({ '/rg': ['1', '2', '3'] }, { 2: broken('/2') });
    const result = await collect();
    expect(result).toMatchObject({ status: 'parcial', errors: ['/2: respondió 500.'] });
    expect(new Set(result.offers.map((o) => o.publicationId))).toEqual(new Set(['1', '3']));
  });

  it('un listado cortado conserva lo que ya entregó y no impide recorrer los demás', async () => {
    const { collect, opened } = createStore({ '/rg': ['1', broken('/rg?p=2')], '/hg': ['2'] });
    expect(await collect()).toMatchObject({ status: 'parcial', errors: ['/rg?p=2: respondió 500.'] });
    expect(opened).toEqual(['/rg', '/hg', '1', '2']);
  });

  it('si no se pudo leer nada, la recolección es fallida', async () => {
    const result = await createStore({ '/rg': [broken('/rg')] }).collect();
    expect(result).toMatchObject({ status: 'fallida', listings: [], offers: [], errors: ['/rg: respondió 500.'] });
  });

  it('tres fallas seguidas detienen el recorrido; una lectura correcta reinicia la cuenta', async () => {
    const failures = Object.fromEntries(['1', '2', '4', '5', '6'].map((id) => [id, broken(`/${id}`)]));
    const { collect, opened } = createStore({ '/rg': ['1', '2', '3', '4', '5', '6', '7'] }, failures);
    expect(await collect()).toMatchObject({ status: 'parcial', errors: { length: 5 } });
    expect(opened).toEqual(['/rg', '1', '2', '3', '4', '5', '6']);
  });

  it('una falla del propio recolector no se disfraza de error de la tienda', async () => {
    const { collect } = createStore({ '/rg': ['1'] }, { 1: new TypeError('undefined') });
    await expect(collect()).rejects.toThrow(TypeError);
  });
});

describe('Tienda que rechaza el acceso', () => {
  it('en un listado: no pide nada más, ni siquiera las fichas que ya encontró', async () => {
    const { collect, opened } = createStore({ '/rg': ['1', denied('/rg?p=2')], '/hg': ['2'] });
    const result = await collect();
    expect(opened).toEqual(['/rg']);
    expect(result).toMatchObject({ status: 'fallida', errors: ['/rg?p=2: la tienda rechazó el acceso (403).'] });
  });

  it('en una ficha: conserva lo leído y no abre las siguientes', async () => {
    const { collect, opened } = createStore({ '/rg': ['1', '2', '3'] }, { 2: denied('/2') });
    const result = await collect();
    expect(opened).toEqual(['/rg', '1', '2']);
    expect(result.status).toBe('parcial');
    expect(result.offers.map((o) => o.publicationId)).toEqual(['1', '1']);
  });
});
