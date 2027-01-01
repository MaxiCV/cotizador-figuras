import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSeededDatabase, type TestDatabase } from '@cotizador/db/testing';
import { createSeedData } from '@cotizador/shared/data/seed';
import { hiddenReason } from '@cotizador/shared/domain/publication';
import { exampleAnswer } from '@cotizador/shared/testing';
import { startApp, type RunningApp } from './start-app.ts';

const data = createSeedData();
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
  it('entrega las publicadas, de menor a mayor precio', async () => {
    for (const product of data.products) {
      const path = `/products/${product.id}/offers`;
      expect(await api.request(path), path).toEqual(exampleAnswer(path));
    }
  });

  it('distingue un producto sin ofertas publicadas de uno que no existe', async () => {
    expect(await api.request('/products/tf-mp-megatron/offers')).toEqual({ status: 200, body: { offers: [] } });
    expect(await api.request('/products/no-existe/offers')).toEqual(notFound('Ese producto ya no está en el catálogo.'));
  });
});

describe('Historial de una oferta', () => {
  it('entrega las observaciones de cada oferta publicada, de la más antigua a la más reciente', async () => {
    for (const offer of data.offers) {
      const path = `/offers/${offer.id}/history`;
      expect(await api.request(path), path).toEqual(exampleAnswer(path));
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
