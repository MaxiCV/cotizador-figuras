import { Injectable } from '@nestjs/common';
import type { OfferDetail, OfferHistory } from '@cotizador/shared/api';
import { Database } from '../database/database.ts';
import { OfferRepository } from './offer.repository.ts';

/** PostgreSQL entrega las fechas como `Date`; el contrato, como texto ISO 8601 en UTC. */
type Row<T extends { observedAt: string }> = Omit<T, 'observedAt'> & { observedAt: Date };
const withIsoDate = <T extends { observedAt: Date }>(row: T) => ({ ...row, observedAt: row.observedAt.toISOString() });

@Injectable()
export class PostgresOfferRepository extends OfferRepository {
  constructor(private readonly database: Database) {
    super();
  }

  async findByProduct(productId: string): Promise<OfferDetail[]> {
    const rows = await this.database.query<Row<OfferDetail>>(
      `
      SELECT o.id,
             json_build_object('id', s.id, 'name', s.name, 'kind', s.kind) AS store,
             CASE WHEN b.id IS NOT NULL
               THEN json_build_object('id', b.id, 'name', b.name, 'commune', b.commune)
             END AS branch,
             o.price, o.availability, o.seller, o.shipping_info AS "shippingInfo", o.url, o.observed_at AS "observedAt"
      FROM offers o
      JOIN stores s ON s.id = o.store_id
      LEFT JOIN branches b ON b.id = o.branch_id
      WHERE o.product_id = $1 AND o.hidden_reason IS NULL
      ORDER BY o.price, o.created_order
      `,
      [productId],
    );
    return rows.map(withIsoDate);
  }

  async isPublished(offerId: string): Promise<boolean> {
    const rows = await this.database.query('SELECT FROM offers WHERE id = $1 AND hidden_reason IS NULL', [offerId]);
    return rows.length > 0;
  }

  async findObservations(offerId: string): Promise<OfferHistory['observations']> {
    const rows = await this.database.query<{ observedAt: Date; price: number }>(
      'SELECT observed_at AS "observedAt", price FROM price_observations WHERE offer_id = $1 ORDER BY observed_at',
      [offerId],
    );
    return rows.map(withIsoDate);
  }
}
