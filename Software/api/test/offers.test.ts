import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSeededDatabase, type TestDatabase } from '@cotizador/db/testing';
import type { OfferDetail, OfferHistory } from '@cotizador/shared/api';
import { createSeedData } from '@cotizador/shared/data/seed';
import { offerHistory } from '@cotizador/shared/domain/history';
import { hiddenReason, publishableOffers } from '@cotizador/shared/domain/publication';
import { startApp, type RunningApp } from './start-app.ts';

const data = createSeedData();
const utc = (date: string) => new Date(date).toISOString();
const notFound = (message: string) => ({ status: 404, body: { error: { code: 'no-encontrado', message } } });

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

describe('Ofertas de un producto', () => {
  it('entrega las mismas que el prototipo, de menor a mayor precio', async () => {
    for (const product of data.products) {
      const offers: OfferDetail[] = publishableOffers(data, product.id).map((o) => ({
        id: o.id,
        store: { id: o.store.id, name: o.store.name, kind: o.store.kind },
        branch: o.branch && { id: o.branch.id, name: o.branch.name, commune: o.branch.commune },
        price: o.price,
        availability: o.availability,
        seller: o.seller ?? null,
        shippingInfo: o.shippingInfo ?? null,
        url: o.url,
        observedAt: utc(o.observedAt),
      }));
      expect(await api.request(`/products/${product.id}/offers`), product.name).toEqual({ status: 200, body: { offers } });
    }
  });

  it('distingue un producto sin ofertas publicadas de uno que no existe', async () => {
    expect(await api.request('/products/tf-mp-megatron/offers')).toEqual({ status: 200, body: { offers: [] } });
    expect(await api.request('/products/no-existe/offers')).toEqual(notFound('Ese producto ya no está en el catálogo.'));
  });
});

describe('Historial de una oferta', () => {
  it('entrega las observaciones de cada oferta publicada, de la más antigua a la más reciente', async () => {
    for (const offer of data.offers.filter((o) => hiddenReason(o, data) === null)) {
      const observations = offerHistory(data, offer.id).map((o) => ({ observedAt: utc(o.observedAt), price: o.price }));
      const body: OfferHistory = { offerId: offer.id, observations };
      expect(await api.request(`/offers/${offer.id}/history`), offer.id).toEqual({ status: 200, body });
    }
  });

  it('responde igual ante una oferta oculta y una desconocida', async () => {
    const hidden = data.offers.filter((o) => hiddenReason(o, data) !== null).map((o) => o.id);
    expect(hidden.length).toBeGreaterThan(0);
    for (const id of [...hidden, 'no-existe']) {
      expect(await api.request(`/offers/${id}/history`), id).toEqual(notFound('Esa oferta ya no está en el catálogo.'));
    }
  });
});
