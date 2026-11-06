import { describe, expect, it } from 'vitest';
import { createSeedData } from '../data/seed';
import { hiddenReason, isOfferPublishable, publishableOffers, visibleProducts } from '../domain/publication';
import { computeQuote } from '../domain/quote';
import { EMPTY_FILTERS, filterProducts, filtersFromParams } from '../domain/filters';
import { createInitialState, reducer } from '../state/reducer';
import { loadState, STORAGE_KEY } from '../state/AppContext';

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
  it.each(['o04', 'o09', 'o17', 'o43', 'o44'])('oculta la oferta %s sin destruir su registro', (id) => {
    const data = createSeedData();
    expect(isOfferPublishable(data.offers.find((o) => o.id === id)!, data)).toBe(false);
    expect(data.offers.find((o) => o.id === id)).toBeDefined();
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
    expect(isOfferPublishable({ ...data.offers[0], price }, data)).toBe(false);
  });
  it('busca sin tildes y combina tienda con rango de precio', () => {
    const data = createSeedData();
    const result = filterProducts(data, { ...EMPTY_FILTERS, q: 'HALCON', store: 'paris', minPrice: 150000, maxPrice: 155000 });
    expect(result).toHaveLength(1);
    expect(result[0].lowest).toBe(154990);
    expect(filterProducts(data, { ...EMPTY_FILTERS, q: 'no-existe-este-producto' })).toEqual([]);
  });
  it('mantiene separadas las variantes HG/RG y Grogu estándar/Flocked', () => {
    const data = createSeedData();
    expect(filterProducts(data, { ...EMPTY_FILTERS, q: 'RX-78-2' })).toHaveLength(2);
    expect(publishableOffers(data, 'gundam-rg-rx-78-2-v2').map((o) => o.id)).not.toContain('o14');
    expect(publishableOffers(data, 'funko-grogu').map((o) => o.id)).not.toContain('o35');
  });
  it('descarta límites inválidos de la URL', () => {
    const filters = filtersFromParams(new URLSearchParams('min=NaN&max=-5&orden=invalido'));
    expect(filters.minPrice).toBeNull();
    expect(filters.maxPrice).toBeNull();
    expect(filters.sort).toBe('relevancia');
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
    expect(isOfferPublishable(state.data.offers.find((o) => o.id === 'o11')!, state.data)).toBe(true);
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

describe('Persistencia', () => {
  it.each(['{', 'null', '{"data":{},"quote":[]}'])('recupera un almacenamiento dañado: %s', (raw) => {
    localStorage.setItem(STORAGE_KEY, raw);
    expect(loadState()).toEqual(createInitialState());
  });
  it('restaura modificaciones y normaliza cantidades duplicadas o inválidas', () => {
    const state = { ...createInitialState(), operator: true };
    state.data.stores[0].name = 'Mirax de ejemplo';
    state.quote = [{ offerId: 'o01', quantity: 400 }, { offerId: 'o01', quantity: 2 }, { offerId: 'inexistente', quantity: 1 }];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    expect(loadState().data.stores[0].name).toBe('Mirax de ejemplo');
    expect(loadState().quote).toEqual([{ offerId: 'o01', quantity: 99 }]);
  });
});
