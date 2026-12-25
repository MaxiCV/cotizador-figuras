import type { CatalogData, PriceObservation } from '../types.ts';
import { calendarDay } from './format.ts';

/** Historial de una oferta, con el nombre que lleva en la leyenda y en la tabla. */
export interface HistorySeries {
  id: string;
  label: string;
  points: Pick<PriceObservation, 'observedAt' | 'price'>[];
}

/** Lo que se observó en un día calendario. */
export interface HistoryDay {
  /** Primera observación del día. */
  observedAt: string;
  /** Precio por serie; falta si ese día no se observó. */
  prices: Partial<Record<string, number>>;
}

const byTime = (a: { observedAt: string }, b: { observedAt: string }) =>
  Date.parse(a.observedAt) - Date.parse(b.observedAt);

/** Observaciones de una oferta, de la más antigua a la más reciente. */
export function offerHistory(data: Pick<CatalogData, 'observations'>, offerId: string): PriceObservation[] {
  return data.observations.filter((o) => o.offerId === offerId).sort(byTime);
}

/**
 * Agrupa las observaciones por día calendario en America/Santiago, del más antiguo al más reciente.
 *
 * Las tiendas recolectadas el mismo día comparten fila aunque cambie la hora. Días distintos nunca se juntan:
 * si una recolección falla y se conserva el dato anterior, ese precio queda en el día en que se observó.
 * Si una oferta se observó más de una vez en un día, vale la última.
 */
export function historyByDay(series: HistorySeries[]): HistoryDay[] {
  const observations = series.flatMap(({ id, points }) => points.map((point) => ({ ...point, id }))).sort(byTime);
  const days = new Map<string, HistoryDay>();
  for (const { id, observedAt, price } of observations) {
    const key = calendarDay(observedAt);
    const day = days.get(key) ?? { observedAt, prices: {} };
    day.prices[id] = price;
    days.set(key, day);
  }
  return [...days.values()];
}
