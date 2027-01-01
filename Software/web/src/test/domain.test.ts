import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeedData } from '@cotizador/shared/data/seed';
import { adminOffers, findPublishedOffer, hiddenReason, publishableOffers, visibleProducts } from '@cotizador/shared/domain/publication';
import { addOffer, computeQuote, normalizeQuote, quantityOf, removeOffer, setQuantity } from '@cotizador/shared/domain/quote';
import { dropUnknownFilters, EMPTY_FILTERS, filtersFromParams, pageFromParams } from '@cotizador/shared/domain/filters';
import { exampleOptions, searchExample } from '@cotizador/shared/testing';
import { checkEdit, createInitialState, reducer, type CatalogEdit } from '../state/reducer';
import { loadState, saveSlice, STORAGE_KEYS } from '../state/storage';
import { isValidHttpUrl } from '@cotizador/shared/validation';
import type { CatalogData } from '@cotizador/shared/types';

describe('Publicación y catálogo', () => {
  it('incluye las cinco líneas y cuatro tiendas, con un producto oculto', () => {
    const data = createSeedData();
    expect(data.products).toHaveLength(15);
    for (const line of ['LEGO', 'Gundam', 'Anime', 'Funko', 'Transformers']) expect(data.products.filter((p) => p.line === line)).toHaveLength(3);
    expect(data.stores).toHaveLength(4);
    expect(data.branches).toHaveLength(8);
    expect(visibleProducts(data)).toHaveLength(14);
    expect(visibleProducts(data).some((p) => p.id === 'tf-mp-megatron')).toBe(false);
  });
  it.each([
    ['o04', 'sin-datos'],
    ['o09', 'agotado'],
    ['o17', 'asociacion-pendiente'],
    ['o43', 'agotado'],
    ['o44', 'sin-datos'],
  ])('oculta la oferta %s (%s) sin destruir su registro', (id, reason) => {
    const data = createSeedData();
    expect(hiddenReason(data.offers.find((o) => o.id === id)!, data)).toBe(reason);
    expect(findPublishedOffer(data, id)).toBeUndefined();
  });
  it('publica precios sin stock informado y conserva historial de ofertas sin datos', () => {
    const data = createSeedData();
    expect(publishableOffers(data, 'lego-halcon-milenario-75257').map((o) => o.id)).toEqual(['o01', 'o03', 'o02']);
    expect(data.observations.filter((p) => p.offerId === 'o04').length).toBeGreaterThan(0);
    for (const point of data.observations) {
      const offer = data.offers.find((o) => o.id === point.offerId)!;
      expect(Date.parse(point.observedAt)).toBeLessThanOrEqual(Date.parse(offer.observedAt));
    }
  });
  it('no atribuye una sucursal de otra tienda a la oferta', () => {
    const data = createSeedData();
    expect(hiddenReason({ ...data.offers[0], branchId: 'paris-concepcion' }, data)).toBe('sucursal-inexistente');
  });
  it.each([-1, 0, 10.5, NaN, Infinity])('rechaza un precio inválido: %s', (price) => {
    const data = createSeedData();
    expect(hiddenReason({ ...data.offers[0], price }, data)).toBe('sin-datos');
  });
  it('busca sin tildes y combina tienda con rango de precio', () => {
    const data = createSeedData();
    const result = searchExample(data, { ...EMPTY_FILTERS, q: 'HALCON', store: 'paris', minPrice: 150000, maxPrice: 155000 });
    expect(result).toHaveLength(1);
    expect(result[0].lowestPrice).toBe(154990);
    expect(searchExample(data, { ...EMPTY_FILTERS, q: 'no-existe-este-producto' })).toEqual([]);
  });
  it('resume, ordena y limita cada producto por su menor precio publicado', () => {
    const data = createSeedData();
    const find = (filters: Partial<typeof EMPTY_FILTERS>) => {
      const found = searchExample(data, { ...EMPTY_FILTERS, ...filters });
      return { lowest: found.map((p) => p.lowestPrice), rg: found.find((p) => p.id === 'gundam-rg-rx-78-2-v2') };
    };
    expect(find({}).rg).toMatchObject({ lowestPrice: 33990, offerCount: 3, storeCount: 2 });
    expect(find({ store: 'weplay' }).rg).toMatchObject({ lowestPrice: 36990, offerCount: 1, storeCount: 1 });
    expect(find({ maxPrice: 33990 }).rg).toBeDefined();
    expect(find({ maxPrice: 33989 }).rg).toBeUndefined();
    const { lowest } = find({ sort: 'precio-asc' });
    expect(lowest).toEqual([...lowest].sort((a, b) => a - b));
  });
  it('mantiene separadas las variantes HG/RG y Grogu estándar/Flocked', () => {
    const data = createSeedData();
    expect(searchExample(data, { ...EMPTY_FILTERS, q: 'RX-78-2' })).toHaveLength(2);
    expect(publishableOffers(data, 'gundam-rg-rx-78-2-v2').map((o) => o.id)).not.toContain('o14');
    expect(publishableOffers(data, 'funko-grogu').map((o) => o.id)).not.toContain('o35');
  });
  it('descarta límites inválidos de la URL', () => {
    const filters = filtersFromParams(new URLSearchParams('min=NaN&max=-5&orden=invalido'));
    expect(filters.minPrice).toBeNull();
    expect(filters.maxPrice).toBeNull();
    expect(filters.sort).toBe('relevancia');
    // La API rechaza un número que no puede representar con exactitud.
    expect(filtersFromParams(new URLSearchParams('max=1e30')).maxPrice).toBe(Number.MAX_SAFE_INTEGER);
  });
  it.each([['3', 3], ['', 1], ['0', 1], ['-2', 1], ['1.5', 1], ['dos', 1], ['1e30', 1]])('lee la página «%s» de la URL como %i', (raw, page) => {
    expect(pageFromParams(new URLSearchParams({ pagina: raw }))).toBe(page);
  });
  it('descarta solo los filtros que ya no son una opción', () => {
    const data = createSeedData();
    const drop = (query: string) => dropUnknownFilters(filtersFromParams(new URLSearchParams(query)), exampleOptions(data));
    const valid = 'q=lego&tipo=model-kit&marca=LEGO&franquicia=Star Wars&tienda=paris&min=10&max=20&orden=nombre';
    expect(drop(valid)).toEqual(filtersFromParams(new URLSearchParams(valid)));
    expect(drop('q=lego&tipo=Model kit&marca=x&franquicia=x&tienda=x&max=20')).toEqual({ ...EMPTY_FILTERS, q: 'lego', maxPrice: 20 });
  });
});

/** Estado inicial con la demostración del operador abierta. */
const operating = () => ({ ...createInitialState(), operator: true });
const reasonOf = (data: CatalogData, offerId: string) => hiddenReason(data.offers.find((o) => o.id === offerId)!, data);

describe('Ofertas resueltas', () => {
  it('entrega precio, tienda, sucursal y ámbito, sin mezclar el historial', () => {
    const data = createSeedData();
    const [cheapest] = publishableOffers(data, 'gundam-rg-rx-78-2-v2');
    expect(cheapest).toMatchObject({
      id: 'o13',
      price: 33990,
      store: { name: 'Mirax' },
      branch: { id: 'mirax-santiago' },
      scopeLabel: 'Sucursal Santiago Centro (Santiago)',
    });
    expect(cheapest).not.toHaveProperty('observations');
    expect(findPublishedOffer(data, 'o11')).toMatchObject({ price: 34990, store: { name: 'Mirax' }, branch: null, scopeLabel: 'Online' });
    expect(findPublishedOffer(data, 'inexistente')).toBeUndefined();
  });
  it('oculta una oferta rechazada aunque tenga precio y stock, y conserva su historial', () => {
    let state = reducer(operating(), { type: 'match/reject', offerId: 'o34' });
    expect(reasonOf(state.data, 'o34')).toBe('asociacion-rechazada');
    expect(publishableOffers(state.data, 'funko-grogu').map((o) => o.id)).toEqual(['o32', 'o33']);

    state = reducer(state, { type: 'quote/add', offerId: 'o01' });
    state = reducer(state, { type: 'match/reject', offerId: 'o01' });
    expect(computeQuote(state.data, state.quote)).toMatchObject({ total: 0, units: 0, unavailable: [{ item: { offerId: 'o01' } }] });
    expect(state.data.observations).toEqual(createSeedData().observations);
  });
  it('al eliminar una tienda oculta sus ofertas y conserva ofertas e historial', () => {
    const before = operating();
    const { data } = reducer(before, { type: 'store/delete', storeId: 'mirax' });
    expect(data.branches.map((b) => b.storeId)).not.toContain('mirax');
    for (const offer of data.offers.filter((o) => o.storeId === 'mirax')) {
      expect(hiddenReason(offer, data)).toBe('tienda-inexistente');
      expect(findPublishedOffer(data, offer.id)).toBeUndefined();
    }
    expect(visibleProducts(before.data).map((p) => p.id)).toContain('funko-grogu-flocked');
    expect(visibleProducts(data).map((p) => p.id)).not.toContain('funko-grogu-flocked');
    expect([data.offers, data.observations]).toEqual([before.data.offers, before.data.observations]);
  });
  it('si una tienda deja de vender online oculta solo sus ofertas online, y vuelven si retoma la venta', () => {
    const before = operating();
    const mirax = before.data.stores.find((s) => s.id === 'mirax')!;
    const offline = reducer(before, { type: 'store/upsert', store: { ...mirax, sellsOnline: false } });
    expect(reasonOf(offline.data, 'o11')).toBe('sin-venta-online');
    expect(publishableOffers(offline.data, 'gundam-rg-rx-78-2-v2').map((o) => o.id)).toEqual(['o13', 'o12']);
    const summary = computeQuote(offline.data, [{ offerId: 'o11', quantity: 2 }, { offerId: 'o13', quantity: 1 }]);
    expect([summary.total, summary.unavailable.map((line) => line.item.offerId)]).toEqual([33990, ['o11']]);
    expect(offline.data.observations).toEqual(before.data.observations);
    expect(reducer(offline, { type: 'store/upsert', store: mirax }).data).toEqual(before.data);
  });
  it('describe todas las ofertas al operador con nombres, ámbito y motivo', () => {
    const data = createSeedData();
    const view = (id: string) => adminOffers(data).find((o) => o.id === id);
    expect(adminOffers(data)).toHaveLength(data.offers.length);
    expect(view('o13')).toMatchObject({
      storeName: 'Mirax',
      scopeLabel: 'Sucursal Santiago Centro (Santiago)',
      hiddenReason: null,
      statusLabel: 'Publicada',
    });
    expect(view('o09')).toMatchObject({ storeName: 'Falabella', scopeLabel: 'Online', hiddenReason: 'agotado', statusLabel: 'La tienda informa agotado' });
    data.stores = data.stores.filter((s) => s.id !== 'mirax');
    data.branches = data.branches.filter((b) => b.storeId !== 'mirax');
    expect(view('o13')).toMatchObject({
      storeName: 'mirax (eliminada)',
      scopeLabel: 'Sucursal eliminada',
      hiddenReason: 'tienda-inexistente',
      statusLabel: 'Tienda eliminada',
    });
  });
});

describe('Cambios del operador', () => {
  const state = operating();
  const [mirax] = state.data.stores;
  const [providencia] = state.data.branches;

  it.each<[string, CatalogEdit, RegExp]>([
    ['una tienda sin nombre', { type: 'store/upsert', store: { ...mirax, name: '  ' } }, /nombre/],
    ['una tienda sin web válida', { type: 'store/upsert', store: { ...mirax, website: 'https://' } }, /dirección web/],
    ['una tienda de tipo desconocido', { type: 'store/upsert', store: { ...mirax, kind: 'otra' as never } }, /tipo de tienda/],
    ['eliminar una tienda que ya no está', { type: 'store/delete', storeId: 'nada' }, /tienda ya no está/],
    ['una sucursal incompleta', { type: 'branch/upsert', branch: { ...providencia, hours: '' } }, /todos los campos/],
    ['una sucursal de una tienda que ya no está', { type: 'branch/upsert', branch: { ...providencia, storeId: 'nada' } }, /tienda .* ya no está/],
    ['cambiar una sucursal de tienda', { type: 'branch/upsert', branch: { ...providencia, storeId: 'paris' } }, /no puede cambiar de tienda/],
    ['eliminar una sucursal que ya no está', { type: 'branch/delete', branchId: 'nada' }, /sucursal ya no está/],
    ['asociar a un producto que no existe', { type: 'match/confirm', offerId: 'o17', productId: 'nada' }, /producto ya no está/],
    ['asociar una oferta que no existe', { type: 'match/confirm', offerId: 'nada', productId: 'funko-grogu' }, /oferta ya no está/],
    ['rechazar una oferta que no existe', { type: 'match/reject', offerId: 'nada' }, /oferta ya no está/],
  ])('rechaza %s, explica por qué y no cambia nada', (_, edit, error) => {
    expect(checkEdit(state, edit)).toEqual({ ok: false, error: expect.stringMatching(error) });
    expect(reducer(state, edit)).toBe(state);
  });
  it('rechaza cualquier cambio fuera de la demostración', () => {
    const edit: CatalogEdit = { type: 'store/delete', storeId: 'mirax' };
    expect(checkEdit(createInitialState(), edit)).toEqual({ ok: false, error: expect.stringMatching(/Entra a la demostración/) });
    expect(checkEdit(state, edit)).toEqual({ ok: true });
  });
  it.each(['https://ejemplo.cl', 'http://localhost:8080/tienda?x=1', 'HTTPS://EJEMPLO.CL'])('acepta la dirección web %s', (url) => {
    expect(isValidHttpUrl(url)).toBe(true);
  });
  it.each(['', 'ejemplo.cl', 'https://', 'https:ejemplo.cl', 'https://con espacio.cl', 'ftp://ejemplo.cl', 'javascript:alert(1)', null, 3])(
    'rechaza la dirección web %s',
    (url) => {
      expect(isValidHttpUrl(url)).toBe(false);
    },
  );
  it('vuelve a leer todo lo que se aceptó guardar', () => {
    const website = 'http://localhost:8080';
    const store = { ...mirax, id: 'nueva', name: 'Ñandú & Cía.', kind: 'multitienda' as const, website, sellsOnline: false };
    let edited = state;
    for (const edit of [
      { type: 'store/upsert', store },
      { type: 'branch/upsert', branch: { ...providencia, id: 'nueva-1', storeId: 'nueva' } },
    ] satisfies CatalogEdit[]) {
      expect(checkEdit(edited, edit)).toEqual({ ok: true });
      edited = reducer(edited, edit);
    }
    saveSlice('catalog', edited.data);
    expect(loadState()).toEqual({ ...createInitialState(), data: edited.data, catalogEdited: true });
  });
});

describe('Cotización y cambios administrativos', () => {
  it('calcula cantidades, subtotales y total sin sumar despacho', () => {
    const summary = computeQuote(createSeedData(), [{ offerId: 'o11', quantity: 2 }, { offerId: 'o12', quantity: 1 }, { offerId: 'o29', quantity: 3 }]);
    expect(summary.total).toBe(148940);
    expect(summary.units).toBe(6);
    expect(summary.groups.map((g) => [g.store.name, g.subtotal])).toEqual([['Mirax', 69980], ['Paris', 41970], ['WePlay', 36990]]);
  });
  it('impide agregar ofertas agotadas, sin datos, ambiguas o inexistentes', () => {
    const initial = createInitialState();
    for (const offerId of ['o04', 'o09', 'o17', 'inexistente']) expect(reducer(initial, { type: 'quote/add', offerId }).quote).toEqual([]);
  });
  it('limita cantidades y agrupa adiciones de la misma oferta', () => {
    let state = reducer(createInitialState(), { type: 'quote/add', offerId: 'o01' });
    state = reducer(state, { type: 'quote/add', offerId: 'o01' });
    expect(state.quote).toEqual([{ offerId: 'o01', quantity: 2 }]);
    state = reducer(state, { type: 'quote/setQuantity', offerId: 'o01', quantity: 1000 });
    expect(state.quote[0].quantity).toBe(99);
    expect(reducer(state, { type: 'quote/setQuantity', offerId: 'o01', quantity: -1 }).quote[0].quantity).toBe(1);
  });
  it('retira una sucursal sin atribuir su stock al canal online ni perder historial', () => {
    let state = { ...createInitialState(), operator: true };
    state = reducer(state, { type: 'quote/add', offerId: 'o13' });
    state = reducer(state, { type: 'branch/delete', branchId: 'mirax-santiago' });
    const summary = computeQuote(state.data, state.quote);
    expect(summary.total).toBe(0);
    expect(summary.unavailable).toHaveLength(1);
    expect(findPublishedOffer(state.data, 'o11')).toBeDefined();
    expect(state.data.observations.some((o) => o.offerId === 'o13')).toBe(true);
  });
  it('exige entrar a la demostración antes de modificar tiendas', () => {
    const initial = createInitialState();
    expect(reducer(initial, { type: 'store/delete', storeId: 'mirax' })).toBe(initial);
  });
  it('confirma una asociación al producto elegido y rechaza otra', () => {
    let state = { ...createInitialState(), operator: true };
    state = reducer(state, { type: 'match/confirm', offerId: 'o17', productId: 'gundam-rg-rx-78-2-v2' });
    expect(publishableOffers(state.data, 'gundam-rg-rx-78-2-v2').map((o) => o.id)).toContain('o17');
    expect(publishableOffers(state.data, 'gundam-hg-rx-78-2-revive').map((o) => o.id)).not.toContain('o17');
    state = reducer(state, { type: 'match/reject', offerId: 'o34' });
    expect(state.data.offers.find((o) => o.id === 'o34')?.matchStatus).toBe('rejected');
  });
  it('restablece datos, lista y sesión simulada', () => {
    const state = reducer({ ...createInitialState(), operator: true }, { type: 'store/delete', storeId: 'mirax' });
    expect(reducer(state, { type: 'reset' })).toEqual(createInitialState());
  });
});

describe('Reglas de la cotización', () => {
  it('responde qué ocurrió al agregar y solo cambia la lista si agregó', () => {
    const data = createSeedData();
    expect(addOffer(data, [], 'o01')).toEqual({ items: [{ offerId: 'o01', quantity: 1 }], result: 'added' });
    const full = [{ offerId: 'o01', quantity: 99 }];
    expect(addOffer(data, [{ offerId: 'o01', quantity: 98 }], 'o01')).toEqual({ items: full, result: 'added' });
    expect(addOffer(data, full, 'o01')).toEqual({ items: full, result: 'capped' });
    for (const id of ['o04', 'o09', 'o17', 'inexistente']) expect(addOffer(data, full, id)).toEqual({ items: full, result: 'unavailable' });
  });
  it('consulta, cambia y quita una oferta sin tocar las demás', () => {
    const items = [{ offerId: 'o01', quantity: 2 }, { offerId: 'o03', quantity: 1 }];
    expect(quantityOf(items, 'o01')).toBe(2);
    expect(quantityOf(items, 'o02')).toBe(0);
    expect(setQuantity(items, 'o01', 5)).toEqual([{ offerId: 'o01', quantity: 5 }, { offerId: 'o03', quantity: 1 }]);
    expect(removeOffer(items, 'o01')).toEqual([{ offerId: 'o03', quantity: 1 }]);
  });
  it('normaliza la forma de lo guardado sin exigir que la oferta exista', () => {
    const stored = [
      { offerId: 'o01', quantity: 400 }, { offerId: 'o01', quantity: 2 }, { offerId: 'ya-no-existe', quantity: 1.9 },
      { offerId: 'o02', quantity: '3' }, { offerId: '', quantity: 1 }, { quantity: 1 }, null, 'o03',
    ];
    expect(normalizeQuote(stored)).toEqual([{ offerId: 'o01', quantity: 99 }, { offerId: 'ya-no-existe', quantity: 1 }]);
    for (const other of [null, undefined, {}, 'o01', 3]) expect(normalizeQuote(other)).toEqual([]);
  });
  it('conserva como no disponibles las líneas cuya oferta o producto ya no existe', () => {
    const data = createSeedData();
    const items = [{ offerId: 'o01', quantity: 1 }, { offerId: 'ya-no-existe', quantity: 2 }];
    const summary = computeQuote(data, items);
    expect(summary.unavailable).toEqual([{ item: items[1], product: undefined, store: undefined }]);
    expect([summary.units, summary.total]).toEqual([1, 149990]);
    const withoutProduct = computeQuote({ ...data, products: [] }, items);
    expect(withoutProduct.unavailable.map((line) => line.item)).toEqual(items);
    expect([withoutProduct.units, withoutProduct.total]).toEqual([0, 0]);
  });
});

describe('Persistencia', () => {
  it.each(['{', 'null', '{"stores":[]}', '[{"offerId":7}]'])('recupera un almacenamiento dañado: %s', (raw) => {
    for (const key of Object.values(STORAGE_KEYS)) localStorage.setItem(key, raw);
    expect(loadState()).toEqual(createInitialState());
  });
  it('restaura cada parte por separado: un catálogo dañado no se lleva la lista ni la sesión', () => {
    const quote = [{ offerId: 'o01', quantity: 2 }, { offerId: 'ya-no-existe', quantity: 1 }];
    saveSlice('quote', quote);
    saveSlice('operator', true);
    const data = createSeedData();
    data.stores[0].name = 'Mirax de ejemplo';
    saveSlice('catalog', data);
    expect(loadState()).toEqual({ data, catalogEdited: true, quote, operator: true });
    data.stores[0].name = '';
    saveSlice('catalog', data);
    expect(loadState()).toEqual({ ...createInitialState(), quote, operator: true });
  });
  it.each<[string, (data: CatalogData) => void]>([
    ['tipo de tienda', (data) => { data.stores[0].kind = 'otro' as never; }],
    ['línea de producto', (data) => { data.products[0].line = 'otro' as never; }],
    ['tipo de producto', (data) => { data.products[0].type = 'otro' as never; }],
    ['disponibilidad', (data) => { data.offers[0].availability = 'otro' as never; }],
    ['estado de asociación', (data) => { data.offers[0].matchStatus = 'otro' as never; }],
    ['estado de recolección', (data) => { data.runs[0].status = 'otro' as never; }],
    ['web de una oferta', (data) => { data.offers[0].url = 'https://'; }],
    ['identificador repetido', (data) => { data.stores[1].id = data.stores[0].id; }],
  ])('descarta un catálogo guardado con un valor inválido: %s', (_, corrupt) => {
    const data = createSeedData();
    corrupt(data);
    saveSlice('catalog', data);
    expect(loadState()).toEqual(createInitialState());
  });
  describe('lista guardada por la versión anterior', () => {
    const legacyKey = 'cotizador-figuras-chile:v1';
    const quote = [{ offerId: 'o01', quantity: 3 }];
    beforeEach(() => localStorage.setItem(legacyKey, JSON.stringify({ data: createSeedData(), quote, operator: true })));

    it('pasa a su clave y desaparece la antigua, sin traer el catálogo ni la sesión', () => {
      expect(loadState()).toEqual({ ...createInitialState(), quote });
      expect(localStorage.getItem(legacyKey)).toBeNull();
      expect(loadState().quote).toEqual(quote);
    });
    it('no reemplaza una lista más reciente', () => {
      const newer = [{ offerId: 'o29', quantity: 1 }];
      saveSlice('quote', newer);
      expect(loadState().quote).toEqual(newer);
      expect(localStorage.getItem(legacyKey)).toBeNull();
    });
    it('espera a otra carga si todavía no se puede guardar en su clave', () => {
      const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Lleno', 'QuotaExceededError'); });
      loadState();
      expect(localStorage.getItem(legacyKey)).not.toBeNull();
      write.mockRestore();
      expect(loadState().quote).toEqual(quote);
    });
  });
  it('informa si el navegador no permite guardar y arranca aunque no permita leer', () => {
    const blocked = () => { throw new DOMException('Bloqueado', 'SecurityError'); };
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    expect(saveSlice('quote', [{ offerId: 'o01', quantity: 1 }])).toBe(false);
    expect(loadState()).toEqual(createInitialState());
  });
});
