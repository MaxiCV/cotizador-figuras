import { Injectable } from '@nestjs/common';
import type { CatalogEntry, CatalogOptions, ProductDetail } from '@cotizador/shared/api';
import { searchTerms, type SortOrder } from '@cotizador/shared/domain/filters';
import { Database } from '../database/database.ts';
import { ProductRepository, type CatalogSearch } from './product.repository.ts';

/** Cada orden termina en `created_order`: sin un desempate fijo, un producto podría repetirse entre páginas. */
const ORDER_BY: Record<SortOrder, string> = {
  relevancia: 'created_order',
  'precio-asc': 'lowest_price, created_order',
  'precio-desc': 'lowest_price DESC, created_order',
  nombre: 'name COLLATE "es-x-icu", created_order',
};

/** Patrón que busca un término en cualquier parte del texto. Sus `%` y `_` no actúan como comodines. */
const containing = (term: string) => `%${term.replace(/[\\%_]/g, '\\$&')}%`;

@Injectable()
export class PostgresProductRepository extends ProductRepository {
  constructor(private readonly database: Database) {
    super();
  }

  async search(search: CatalogSearch): Promise<{ products: CatalogEntry[]; total: number }> {
    const orderBy = ORDER_BY[search.sort];
    // El total va en la misma consulta. Si la página está vacía queda una fila, solo con él.
    const rows = await this.database.query<{ total: number; product: CatalogEntry | null }>(
      `
      WITH published AS (
        SELECT product_id,
               min(price) AS lowest_price,
               count(*) AS offer_count,
               count(DISTINCT store_id) AS store_count
        FROM offers
        WHERE hidden_reason IS NULL AND ($1 = '' OR store_id = $1)
        GROUP BY product_id
      ), found AS (
        SELECT p.id, p.name, p.line_id, p.brand, p.franchise, p.created_order,
               o.lowest_price, o.offer_count, o.store_count
        FROM products p
        JOIN published o ON o.product_id = p.id
        WHERE p.search_text LIKE ALL ($2::text[])
          AND ($3 = '' OR p.type_id = $3)
          AND ($4 = '' OR p.brand = $4)
          AND ($5 = '' OR p.franchise = $5)
          AND ($6::bigint IS NULL OR o.lowest_price >= $6)
          AND ($7::bigint IS NULL OR o.lowest_price <= $7)
      ), page AS (
        SELECT row_number() OVER (ORDER BY ${orderBy}) AS position, *
        FROM found
        ORDER BY ${orderBy}
        LIMIT $8 OFFSET ($9::bigint - 1) * $8
      )
      SELECT count.total,
             CASE WHEN page.id IS NOT NULL THEN json_build_object(
               'id', page.id,
               'name', page.name,
               'line', json_build_object('id', line.id, 'name', line.name),
               'brand', page.brand,
               'franchise', page.franchise,
               'lowestPrice', page.lowest_price,
               'offerCount', page.offer_count,
               'storeCount', page.store_count
             ) END AS product
      FROM (SELECT count(*)::int AS total FROM found) AS count
      LEFT JOIN page ON true
      LEFT JOIN product_lines line ON line.id = page.line_id
      ORDER BY page.position
      `,
      [
        search.store,
        searchTerms(search.q).map(containing),
        search.type,
        search.brand,
        search.franchise,
        search.minPrice,
        search.maxPrice,
        search.pageSize,
        search.page,
      ],
    );
    return {
      products: rows.map((row) => row.product).filter((product) => product !== null),
      total: rows[0].total,
    };
  }

  async findOptions(): Promise<CatalogOptions> {
    const [options] = await this.database.query<CatalogOptions>(`
      WITH visible AS (
        SELECT DISTINCT p.type_id, p.brand::text, p.franchise::text
        FROM products p
        JOIN offers o ON o.product_id = p.id
        WHERE o.hidden_reason IS NULL
      )
      SELECT
        ARRAY(
          SELECT json_build_object('id', id, 'name', name) FROM product_types
          WHERE id IN (SELECT type_id FROM visible)
          ORDER BY name COLLATE "es-x-icu"
        ) AS types,
        ARRAY(SELECT brand FROM visible GROUP BY brand ORDER BY brand COLLATE "es-x-icu") AS brands,
        ARRAY(SELECT franchise FROM visible GROUP BY franchise ORDER BY franchise COLLATE "es-x-icu") AS franchises,
        ARRAY(
          SELECT json_build_object('id', id, 'name', name) FROM stores
          WHERE deleted_at IS NULL
          ORDER BY created_order
        ) AS stores
    `);
    return options;
  }

  async find(id: string): Promise<ProductDetail | undefined> {
    const [product] = await this.database.query<ProductDetail>(
      `
      SELECT p.id, p.name,
             json_build_object('id', line.id, 'name', line.name) AS line,
             json_build_object('id', type.id, 'name', type.name) AS type,
             p.brand, p.franchise, p.model, p.scale, p.edition, p.description
      FROM products p
      JOIN product_lines line ON line.id = p.line_id
      JOIN product_types type ON type.id = p.type_id
      WHERE p.id = $1
      `,
      [id],
    );
    return product;
  }
}
