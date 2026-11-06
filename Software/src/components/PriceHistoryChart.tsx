import { formatCLP, formatShortDate } from '../domain/format';

export interface ChartSeries {
  id: string;
  label: string;
  points: { observedAt: string; price: number }[];
}

const COLORS = ['#1d4e89', '#c1121f', '#1f7a6d', '#c45500', '#6a2c91', '#4a4e69'];
const WIDTH = 640;
const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 32, left: 84 };

/** Gráfico SVG simple del historial de precios, con tabla accesible equivalente. */
export function PriceHistoryChart({ series }: { series: ChartSeries[] }) {
  const all = series.flatMap((s) => s.points);
  if (all.length === 0) return <p className="muted">No hay historial disponible.</p>;

  const times = all.map((p) => Date.parse(p.observedAt));
  const prices = all.map((p) => p.price);
  const tMin = Math.min(...times);
  const tMax = Math.max(...times);
  const rawMin = Math.min(...prices);
  const rawMax = Math.max(...prices);
  const margin = Math.max(1000, (rawMax - rawMin) * 0.1);
  const pMin = rawMin - margin;
  const pMax = rawMax + margin;

  const x = (t: number) => PAD.left + ((t - tMin) / Math.max(1, tMax - tMin)) * (WIDTH - PAD.left - PAD.right);
  const y = (p: number) => PAD.top + (1 - (p - pMin) / Math.max(1, pMax - pMin)) * (HEIGHT - PAD.top - PAD.bottom);

  const yTicks = Array.from({ length: 4 }, (_, i) => pMin + ((pMax - pMin) * i) / 3);
  const dates = [...new Set(all.map((p) => p.observedAt))].sort();
  const xTicks = dates.filter((_, i) => i % 2 === 0 || i === dates.length - 1);

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Gráfico del historial de precios por oferta">
        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className="chart-label">
              {formatCLP(Math.round(tick / 10) * 10)}
            </text>
          </g>
        ))}
        {xTicks.map((d) => (
          <text key={d} x={x(Date.parse(d))} y={HEIGHT - 10} textAnchor="middle" className="chart-label">
            {formatShortDate(d)}
          </text>
        ))}
        {series.map((s, i) => {
          const color = COLORS[i % COLORS.length];
          const path = s.points.map((p) => `${x(Date.parse(p.observedAt))},${y(p.price)}`).join(' ');
          return (
            <g key={s.id}>
              <polyline points={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
              {s.points.map((p) => (
                <circle key={p.observedAt} cx={x(Date.parse(p.observedAt))} cy={y(p.price)} r={3} fill={color} />
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption>
        <ul className="legend">
          {series.map((s, i) => (
            <li key={s.id}>
              <span className="legend-swatch" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ul>
      </figcaption>
      <details className="chart-table">
        <summary>Ver datos del historial en tabla</summary>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                {series.map((s) => (
                  <th scope="col" key={s.id}>
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dates.map((d) => (
                <tr key={d}>
                  <th scope="row">{formatShortDate(d)}</th>
                  {series.map((s) => {
                    const point = s.points.find((p) => p.observedAt === d);
                    return <td key={s.id}>{point ? formatCLP(point.price) : '—'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
