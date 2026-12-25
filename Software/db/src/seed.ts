import type { ClientBase } from 'pg';
import { createSeedData } from '@cotizador/shared/data/seed';
import { normalize, searchText } from '@cotizador/shared/domain/filters';
import { hiddenReason } from '@cotizador/shared/domain/publication';
import { PRODUCT_LINES, PRODUCT_TYPES } from '@cotizador/shared/types';
import { runCommand } from './connection.ts';

type Row = Record<string, unknown>;

/** «Figura de acción» → `figura-de-accion`: las líneas y los tipos de ejemplo solo traen su nombre. */
const slug = (name: string) => normalize(name).replace(/[^a-z0-9]+/g, '-');

/** Filas de ejemplo por tabla. El orden importa: ninguna tabla referencia a una posterior. */
function exampleRows(): Record<string, Row[]> {
  const data = createSeedData();
  return {
    stores: data.stores.map((s) => ({
      id: s.id,
      name: s.name,
      kind: s.kind,
      website: s.website,
      description: s.description,
      sells_online: s.sellsOnline,
    })),
    branches: data.branches.map((b) => ({
      id: b.id,
      store_id: b.storeId,
      name: b.name,
      address: b.address,
      commune: b.commune,
      region: b.region,
      hours: b.hours,
    })),
    product_lines: PRODUCT_LINES.map((name) => ({ id: slug(name), name })),
    product_types: PRODUCT_TYPES.map((name) => ({ id: slug(name), name })),
    products: data.products.map((p) => ({
      id: p.id,
      name: p.name,
      line_id: slug(p.line),
      type_id: slug(p.type),
      brand: p.brand,
      franchise: p.franchise,
      model: p.model,
      scale: p.scale,
      edition: p.edition,
      description: p.description,
      search_text: searchText(p),
    })),
    // El ejemplo no trae fuente ni publicación de origen: se usan la tienda y la propia oferta.
    sources: data.stores.map((s) => ({ id: s.id, store_id: s.id })),
    offers: data.offers.map((o) => ({
      id: o.id,
      source: o.storeId,
      publication_id: o.id,
      seller: o.seller,
      store_id: o.storeId,
      branch_id: o.branchId,
      product_id: o.productId,
      source_title: o.sourceTitle,
      price: o.price,
      url: o.url,
      observed_at: o.observedAt,
      availability: o.availability,
      shipping_info: o.shippingInfo,
      match_status: o.matchStatus,
      hidden_reason: hiddenReason(o, data),
    })),
    price_observations: data.observations.map((o) => ({
      offer_id: o.offerId,
      observed_at: o.observedAt,
      price: o.price,
    })),
    collection_runs: data.runs.map((r) => ({
      id: r.id,
      source: r.storeId,
      started_at: r.startedAt,
      finished_at: r.finishedAt,
      status: r.status,
      offers_read: r.offersRead,
      errors: r.errors,
      message: r.message,
    })),
  };
}

async function insert(client: ClientBase, table: string, row: Row): Promise<void> {
  const columns = Object.keys(row);
  const values = columns.map((_, i) => `$${i + 1}`);
  await client.query(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${values.join(', ')})`, Object.values(row));
}

/** Carga los datos de ejemplo, todos o ninguno. Exige una base sin datos, para no mezclarlos con otros. */
export async function seed(client: ClientBase): Promise<void> {
  const tables = exampleRows();
  const filled = Object.keys(tables).map((table) => `EXISTS (SELECT FROM ${table})`);
  await client.query('BEGIN');
  try {
    const { rows } = await client.query(`SELECT ${filled.join(' OR ')} AS filled`);
    if (rows[0].filled) {
      throw new Error('La base ya tiene datos y no se cargó nada. Para borrarlos y volver al ejemplo usa «npm run db:reset».');
    }
    for (const [table, rows] of Object.entries(tables)) {
      for (const row of rows) await insert(client, table, row);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

if (import.meta.main) {
  await runCommand(async (client) => {
    await seed(client);
    console.log('Datos de ejemplo cargados.');
  });
}
