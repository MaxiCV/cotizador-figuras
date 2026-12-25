import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseError } from 'pg';
import type { HiddenReason } from '@cotizador/shared/domain/publication';
import { AVAILABILITIES, MATCH_STATUSES, STORE_KINDS } from '@cotizador/shared/types';
import { migrate } from '../src/migrate.ts';
import { seed } from '../src/seed.ts';
import { createTestDatabase, silent, type TestDatabase } from './database.ts';

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await migrate(db.client, silent);
  await seed(db.client);
});
afterAll(() => db?.drop());

// Cada prueba parte del ejemplo recién cargado.
beforeEach(() => db.client.query('BEGIN'));
afterEach(() => db.client.query('ROLLBACK'));

/** Intenta un cambio y devuelve la restricción que lo rechazó, o `null` si se aceptó. */
async function rejectedBy(sql: string, values?: unknown[]): Promise<string | null> {
  await db.client.query('SAVEPOINT intento');
  try {
    await db.client.query(sql, values);
    return null;
  } catch (error) {
    await db.client.query('ROLLBACK TO intento');
    const { constraint } = error as DatabaseError;
    if (!constraint) throw error; // Falló por otra cosa, como un error de sintaxis.
    return constraint;
  }
}

const COPIED_COLUMNS = {
  offers: `source, publication_id, seller, store_id, branch_id, product_id, source_title, price,
    url, observed_at, availability, match_status, hidden_reason`,
  products: 'name, line_id, type_id, brand, franchise, model, scale, edition, description, search_text',
};

/** Inserta una copia de una fila con otro identificador y, si se indica, un campo distinto. */
function copy(table: keyof typeof COPIED_COLUMNS, id: string, column?: string, value?: string): string {
  const columns = COPIED_COLUMNS[table];
  const values = column ? columns.replace(new RegExp(`\\b${column}\\b`), `'${value}'`) : columns;
  return `INSERT INTO ${table} (id, ${columns}) SELECT 'copia', ${values} FROM ${table} WHERE id = '${id}'`;
}

describe('Datos que la base rechaza', () => {
  it.each([
    ['un precio en cero', "UPDATE offers SET price = 0 WHERE id = 'o01'", 'clp_check'],
    ['un precio negativo en el historial', "UPDATE price_observations SET price = -1 WHERE offer_id = 'o01'", 'clp_check'],
    [
      'una oferta en la sucursal de otra tienda',
      "UPDATE offers SET branch_id = 'paris-concepcion' WHERE id = 'o13'",
      'offers_branch_store_fkey',
    ],
    ['una fuente usada por dos tiendas', "UPDATE offers SET store_id = 'paris' WHERE id = 'o01'", 'offers_source_store_fkey'],
    [
      'una oferta confirmada sin producto',
      "UPDATE offers SET product_id = NULL WHERE id = 'o01'",
      'offers_confirmed_product_check',
    ],
    ['una oferta publicada sin precio', "UPDATE offers SET price = NULL WHERE id = 'o01'", 'offers_published_check'],
    [
      'una oferta publicada sin confirmar',
      "UPDATE offers SET match_status = 'pending' WHERE id = 'o01'",
      'offers_published_check',
    ],
    ['la misma publicación dos veces, sin vendedor ni sucursal', copy('offers', 'o01'), 'offers_origin_key'],
    ['borrar una oferta con historial', "DELETE FROM offers WHERE id = 'o01'", 'price_observations_offer_id_fkey'],
    [
      'dos observaciones de una oferta en el mismo momento',
      "INSERT INTO price_observations SELECT * FROM price_observations WHERE offer_id = 'o01' LIMIT 1",
      'price_observations_pkey',
    ],
    [
      'un producto repetido con otras mayúsculas y sin tildes',
      copy('products', 'lego-halcon-milenario-75257', 'name', 'lego star wars HALCON milenario 75257'),
      'products_variant_key',
    ],
    ['una línea con un nombre ya usado', "INSERT INTO product_lines VALUES ('otra', 'lego')", 'product_lines_name_key'],
    ['un tipo con un nombre ya usado', "INSERT INTO product_types VALUES ('otro', 'FIGURA DE ACCION')", 'product_types_name_key'],
    ['eliminar una línea con productos', "DELETE FROM product_lines WHERE id = 'lego'", 'products_line_id_fkey'],
    ['eliminar un tipo con productos', "DELETE FROM product_types WHERE id = 'model-kit'", 'products_type_id_fkey'],
    [
      'un producto de una línea que no existe',
      "UPDATE products SET line_id = 'hot-wheels' WHERE id = 'funko-grogu'",
      'products_line_id_fkey',
    ],
    [
      'una recolección completa con errores',
      "UPDATE collection_runs SET errors = 1 WHERE id = 'r01'",
      'collection_runs_status_check',
    ],
    [
      'una recolección fallida que leyó ofertas',
      "UPDATE collection_runs SET offers_read = 3 WHERE id = 'r04'",
      'collection_runs_status_check',
    ],
    [
      'una recolección que termina antes de empezar',
      "UPDATE collection_runs SET finished_at = started_at - interval '1 minute' WHERE id = 'r01'",
      'collection_runs_period_check',
    ],
    [
      'un identificador con mayúsculas o espacios',
      "INSERT INTO product_lines VALUES ('Hot Wheels', 'Hot Wheels')",
      'entity_id_check',
    ],
    ['un nombre en blanco', "UPDATE stores SET name = '   ' WHERE id = 'mirax'", 'text_80_check'],
    ['un nombre de tienda de 81 caracteres', "UPDATE stores SET name = repeat('a', 81) WHERE id = 'mirax'", 'text_80_check'],
    ['un sitio web sin protocolo', "UPDATE stores SET website = 'mirax.cl' WHERE id = 'mirax'", 'http_url_check'],
  ])('%s', async (_, sql, constraint) => {
    expect(await rejectedBy(sql)).toBe(constraint);
  });
});

describe('Datos que la base acepta', () => {
  it.each([
    ['la misma publicación con otro vendedor', copy('offers', 'o02', 'seller', 'Otro vendedor')],
    ['la misma publicación en una sucursal de la tienda', copy('offers', 'o01', 'branch_id', 'mirax-santiago')],
    ['la misma figura en otra edición', copy('products', 'funko-spider-man', 'edition', 'Metallic')],
    ['una publicación pendiente sin producto candidato', "UPDATE offers SET product_id = NULL WHERE id = 'o17'"],
    ['una segunda fuente de una tienda', "INSERT INTO sources VALUES ('falabella-marketplace', 'falabella')"],
    [
      'eliminar una línea sin productos',
      `INSERT INTO product_lines VALUES ('hot-wheels', 'Hot Wheels');
       DELETE FROM product_lines WHERE id = 'hot-wheels'`,
    ],
  ])('%s', async (_, sql) => {
    expect(await rejectedBy(sql)).toBeNull();
  });
});

describe('Valores cerrados', () => {
  // `Record` obliga a completar esta lista si `HiddenReason` gana un motivo.
  const reasons: Record<HiddenReason, true> = {
    'asociacion-pendiente': true,
    'asociacion-rechazada': true,
    'tienda-inexistente': true,
    'sucursal-inexistente': true,
    'sin-venta-online': true,
    'sin-datos': true,
    agotado: true,
  };

  it.each([
    ['stores', 'kind', 'mirax', STORE_KINDS],
    ['offers', 'availability', 'o01', AVAILABILITIES],
    // Oculta, porque una oferta publicada solo puede estar confirmada.
    ['offers', 'match_status', 'o17', MATCH_STATUSES],
    ['offers', 'hidden_reason', 'o17', Object.keys(reasons)],
  ])('%s.%s admite los mismos valores que el código, y ningún otro', async (table, column, id, values) => {
    const set = `UPDATE ${table} SET ${column} = $1 WHERE id = '${id}'`;
    for (const value of values) expect(await rejectedBy(set, [value])).toBeNull();
    expect(await rejectedBy(set, ['otro'])).toBe(`${table}_${column}_check`);
  });
});
