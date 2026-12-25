import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PriceHistoryChart } from '../components/PriceHistoryChart';
import { createSeedData } from '@cotizador/shared/data/seed';
import { formatShortDate } from '@cotizador/shared/domain/format';
import { historyByDay, offerHistory, type HistorySeries } from '@cotizador/shared/domain/history';

const series = (id: string, ...points: [observedAt: string, price: number][]): HistorySeries => ({
  id,
  label: id,
  points: points.map(([observedAt, price]) => ({ observedAt, price })),
});
const pricesByDay = (...all: HistorySeries[]) => historyByDay(all).map((day) => day.prices);

describe('Historial de una oferta', () => {
  it('ordena sus observaciones por momento, aunque las fechas usen husos distintos', () => {
    const observations = [
      { offerId: 'a', observedAt: '2026-11-03T09:00:00-03:00', price: 2 }, // 12:00 UTC
      { offerId: 'b', observedAt: '2026-11-03T10:00:00.000Z', price: 9 },
      { offerId: 'a', observedAt: '2026-11-03T11:30:00.000Z', price: 1 },
    ];
    expect(offerHistory({ observations }, 'a').map((o) => o.price)).toEqual([1, 2]);
    expect(offerHistory({ observations }, 'c')).toEqual([]);
  });
  it('termina en la fecha que declara cada oferta de ejemplo, también si ya no tiene precio', () => {
    const data = createSeedData();
    const withHistory = data.offers.filter((offer) => offer.matchStatus !== 'pending');
    for (const offer of withHistory) {
      expect([offer.id, Date.parse(offerHistory(data, offer.id).at(-1)!.observedAt)]).toEqual([offer.id, Date.parse(offer.observedAt)]);
    }
    const withoutPrice = data.offers.filter((offer) => offer.price === null);
    expect(withoutPrice.map((offer) => [offer.id, offer.observedAt.slice(0, 10)])).toEqual([
      ['o04', '2026-10-20'],
      ['o36', '2026-10-20'],
      ['o44', '2026-10-20'],
    ]);
  });
});

describe('Historial por día calendario', () => {
  it('junta en un día a las tiendas recolectadas a distinta hora', () => {
    const mirax = series('mirax', ['2026-11-03T09:12:00-03:00', 100]);
    const falabella = series('falabella', ['2026-11-03T21:40:00-03:00', 200]);
    expect(historyByDay([falabella, mirax])).toEqual([
      { observedAt: '2026-11-03T09:12:00-03:00', prices: { mirax: 100, falabella: 200 } },
    ]);
  });
  it('no junta días distintos: el dato conservado tras un fallo queda en el día en que se observó', () => {
    const paris = series('paris', ['2026-11-01T09:55:00-03:00', 1], ['2026-11-02T09:55:00-03:00', 2]);
    const mirax = series('mirax', ['2026-11-01T09:12:00-03:00', 3], ['2026-11-02T09:12:00-03:00', 4], ['2026-11-03T09:12:00-03:00', 5]);
    expect(pricesByDay(paris, mirax)).toEqual([{ paris: 1, mirax: 3 }, { paris: 2, mirax: 4 }, { mirax: 5 }]);
  });
  it.each([
    ['verano, UTC-3', '2026-11-02T12:00:00.000Z', '2026-11-03T02:30:00.000Z', '2026-11-03T03:30:00.000Z'],
    ['invierno, UTC-4', '2026-06-30T12:00:00.000Z', '2026-07-01T03:30:00.000Z', '2026-07-01T04:30:00.000Z'],
  ])('corta el día a medianoche de Chile continental y no a medianoche UTC (%s)', (_, noon, beforeMidnight, afterMidnight) => {
    const days = pricesByDay(series('a', [noon, 1]), series('b', [beforeMidnight, 2]), series('c', [afterMidnight, 3]));
    expect(days).toEqual([{ a: 1, b: 2 }, { c: 3 }]);
  });
  it('distingue el mismo día de años distintos', () => {
    expect(pricesByDay(series('a', ['2025-11-03T12:00:00Z', 1], ['2026-11-03T12:00:00Z', 2]))).toEqual([{ a: 1 }, { a: 2 }]);
  });
  it('si una oferta se observó más de una vez en un día, vale la última', () => {
    expect(pricesByDay(series('a', ['2026-11-03T20:00:00-03:00', 2], ['2026-11-03T08:00:00-03:00', 1]))).toEqual([{ a: 2 }]);
  });
  it('sin observaciones no hay días', () => {
    expect(historyByDay([])).toEqual([]);
    expect(historyByDay([series('a')])).toEqual([]);
  });
});

describe('Gráfico del historial', () => {
  const dayLabels = (container: HTMLElement) =>
    [...container.querySelectorAll('svg text[text-anchor="middle"]')].map((label) => label.textContent);

  it('rotula cada día una sola vez y ubica cada observación en su propia hora', () => {
    const at = (day: number, hour: string) => `2026-11-0${day}T${hour}:00:00-03:00`;
    const stores = ['09', '12', '21'].map((hour) => series(hour, [at(2, hour), 10000], [at(3, hour), 11000]));
    const { container } = render(<PriceHistoryChart series={stores} />);
    expect(dayLabels(container)).toEqual([formatShortDate(at(2, '09')), formatShortDate(at(3, '09'))]);
    const positions = [...container.querySelectorAll('circle')].map((point) => point.getAttribute('cx'));
    expect(new Set(positions).size).toBe(6);
  });
  it('si dos días seguidos quedan muy juntos rotula el más reciente, sin quitar puntos ni filas', () => {
    const paris = ['2026-10-19T12:00:00Z', '2026-10-26T12:00:00Z', '2026-11-02T12:00:00Z'];
    const mirax = ['2026-10-20T12:00:00Z', '2026-10-27T12:00:00Z', '2026-11-03T12:00:00Z'];
    const stores = [paris, mirax].map((dates, i) => series(String(i), ...dates.map((date): [string, number] => [date, 10000])));
    const { container } = render(<PriceHistoryChart series={stores} />);
    expect(dayLabels(container)).toEqual(mirax.map(formatShortDate));
    expect(container.querySelectorAll('circle')).toHaveLength(6);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(6);
  });
});
