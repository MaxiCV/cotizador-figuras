import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSeedData } from '@cotizador/shared/data/seed';
import { EMPTY_FILTERS, filterProducts, normalize } from '@cotizador/shared/domain/filters';
import { offerHistory } from '@cotizador/shared/domain/history';
import { hiddenReason, publishableOffers } from '@cotizador/shared/domain/publication';
import { migrate } from '../src/migrate.ts';
import { reset } from '../src/reset.ts';
import { seed } from '../src/seed.ts';
import { createTestDatabase, silent, type TestDatabase } from './database.ts';

const data = createSeedData();
let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await migrate(db.client, silent);
  await seed(db.client);
});
afterAll(() => db?.drop());

async function query(sql: string, values?: unknown[]) {
  const { rows } = await db.client.query(sql, values);
  return rows;
}
const ids = async (sql: string, values?: unknown[]) => (await query(sql, values)).map((row) => row.id);

describe('Base cargada con el ejemplo', () => {
  it('no repite migraciones ya aplicadas', async () => {
    expect(await migrate(db.client, silent)).toEqual([]);
  });

  it.each([
    ['stores', data.stores.length],
    ['branches', data.branches.length],
    ['product_lines', 5],
    ['product_types', 5],
    ['products', data.products.length],
    ['offers', data.offers.length],
    ['price_observations', data.observations.length],
    ['collection_runs', data.runs.length],
  ])('%s tiene %i filas', async (table, count) => {
    expect(await query(`SELECT count(*)::int AS count FROM ${table}`)).toEqual([{ count }]);
  });

  it('conserva el orden del catálogo', async () => {
    expect(await ids('SELECT id FROM products ORDER BY created_order')).toEqual(data.products.map((p) => p.id));
  });

  it('publica las mismas ofertas que el prototipo, en el mismo orden', async () => {
    for (const product of data.products) {
      const published = await ids(
        'SELECT id FROM offers WHERE product_id = $1 AND hidden_reason IS NULL ORDER BY price, created_order',
        [product.id],
      );
      expect(published, product.name).toEqual(publishableOffers(data, product.id).map((o) => o.id));
    }
  });

  it('guarda por qué se oculta cada oferta', async () => {
    const stored = await query('SELECT id, hidden_reason FROM offers ORDER BY created_order');
    expect(stored).toEqual(data.offers.map((o) => ({ id: o.id, hidden_reason: hiddenReason(o, data) })));
  });

  it('conserva el historial, también el de ofertas ocultas', async () => {
    for (const offer of data.offers) {
      const stored = await query(
        'SELECT observed_at, price FROM price_observations WHERE offer_id = $1 ORDER BY observed_at',
        [offer.id],
      );
      expect(stored, offer.id).toEqual(
        offerHistory(data, offer.id).map((o) => ({ observed_at: new Date(o.observedAt), price: o.price })),
      );
    }
  });

  const searches = ['halcon', 'RX-78-2', 'grogu FLOCKED', 'figuarts goku', '1/144 gundam', 'inexistente'];
  it.each(searches)('encuentra lo mismo al buscar «%s»', async (q) => {
    const terms = normalize(q).split(/\s+/).map((term) => `%${term}%`);
    const found = await ids(
      `SELECT id FROM products p
       WHERE search_text LIKE ALL ($1) AND EXISTS (SELECT FROM offers WHERE product_id = p.id AND hidden_reason IS NULL)
       ORDER BY created_order`,
      [terms],
    );
    expect(found).toEqual(filterProducts(data, { ...EMPTY_FILTERS, q }).map((r) => r.product.id));
  });
});

describe('Volver a cargar', () => {
  it('no toca una base que ya tiene datos', async () => {
    await db.client.query("UPDATE stores SET name = 'Editada' WHERE id = 'mirax'");
    await expect(seed(db.client)).rejects.toThrow('La base ya tiene datos');
    expect(await query("SELECT name FROM stores WHERE id = 'mirax'")).toEqual([{ name: 'Editada' }]);
  });

  it('repone el ejemplo completo, sin restos de los cambios', async () => {
    await db.client.query("INSERT INTO product_lines VALUES ('hot-wheels', 'Hot Wheels')");
    await reset(db.client, silent);
    expect(await query("SELECT name FROM stores WHERE id = 'mirax'")).toEqual([{ name: 'Mirax' }]);
    expect(await ids('SELECT id FROM stores ORDER BY created_order')).toEqual(data.stores.map((s) => s.id));
    expect(await ids("SELECT id FROM product_lines WHERE id = 'hot-wheels'")).toEqual([]);
  });
});
