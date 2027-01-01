import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSeededDatabase, type TestDatabase } from '@cotizador/db/testing';
import { createSeedData } from '@cotizador/shared/data/seed';
import { exampleAnswer } from '@cotizador/shared/testing';
import type { Branch, Store } from '@cotizador/shared/types';
import { startApp, type RunningApp } from './start-app.ts';

const { stores } = createSeedData();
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

describe('Directorio de tiendas', () => {
  it('entrega todas las tiendas, en el orden en que se crearon', async () => {
    expect(await api.request('/stores')).toEqual({ status: 200, body: { stores } });
    expect(await api.request('/stores')).toEqual(exampleAnswer('/stores'));
  });

  it('entrega las sucursales de cada tienda', async () => {
    for (const store of stores) {
      const path = `/stores/${store.id}/branches`;
      expect(await api.request(path), path).toEqual(exampleAnswer(path));
    }
  });

  it('responde 404 si la tienda no existe', async () => {
    expect(await api.request('/stores/no-existe/branches')).toEqual({
      status: 404,
      body: { error: { code: 'no-encontrado', message: 'Esa tienda ya no está registrada.' } },
    });
  });

  it('no muestra lo que se dio de baja', async () => {
    await db.client.query("UPDATE branches SET deleted_at = now() WHERE id = 'paris-concepcion'");
    await db.client.query("UPDATE stores SET deleted_at = now() WHERE id = 'mirax'");
    const listed = await api.request<{ stores: Store[] }>('/stores');
    expect(listed.body.stores.map((s) => s.id)).toEqual(['weplay', 'falabella', 'paris']);
    expect((await api.request('/stores/mirax/branches')).status).toBe(404);
    const paris = await api.request<{ branches: Branch[] }>('/stores/paris/branches');
    expect(paris.body.branches.map((b) => b.id)).toEqual(['paris-puente-alto']);
  });
});
