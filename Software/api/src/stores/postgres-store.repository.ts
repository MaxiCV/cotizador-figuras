import { Injectable } from '@nestjs/common';
import type { Branch, Store } from '@cotizador/shared/types';
import { Database } from '../database/database.ts';
import { StoreRepository } from './store.repository.ts';

@Injectable()
export class PostgresStoreRepository extends StoreRepository {
  constructor(private readonly database: Database) {
    super();
  }

  findAll(): Promise<Store[]> {
    return this.database.query<Store>(`
      SELECT id, name, kind, website, description, sells_online AS "sellsOnline"
      FROM stores
      WHERE deleted_at IS NULL
      ORDER BY created_order
    `);
  }

  async exists(storeId: string): Promise<boolean> {
    const rows = await this.database.query('SELECT FROM stores WHERE id = $1 AND deleted_at IS NULL', [storeId]);
    return rows.length > 0;
  }

  findBranches(storeId: string): Promise<Branch[]> {
    return this.database.query<Branch>(
      `
      SELECT id, store_id AS "storeId", name, address, commune, region, hours
      FROM branches
      WHERE store_id = $1 AND deleted_at IS NULL
      ORDER BY created_order
      `,
      [storeId],
    );
  }
}
