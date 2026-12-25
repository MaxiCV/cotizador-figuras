import { useEffect, useRef, useState } from 'react';
import { formatCLP, formatShortDate } from '@cotizador/shared/domain/format';
import { historyByDay, type HistorySeries } from '@cotizador/shared/domain/history';

const COLORS = Array.from({ length: 6 }, (_, i) => `var(--chart-series-${i + 1})`);
// El trazo se repite en la leyenda para identificar series sin depender del color.
const DASHES = [undefined, '8 4', '2 4', '10 4 2 4', '5 3', '10 3 2 3 2 3'];
const INITIAL_WIDTH = 640;
const HEIGHT = 240;
const PAD = { top: 16, right: 24, bottom: 36, left: 84 };
/** Distancia mínima entre los centros de dos etiquetas de día para que no se encimen. */
const LABEL_GAP = 48;

/**
 * Gráfico SVG simple del historial de precios, con tabla accesible equivalente.
 * El gráfico ubica cada observación en su fecha y hora; la tabla y las etiquetas del eje van por día.
 */
export function PriceHistoryChart({ series }: { series: HistorySeries[] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(INITIAL_WIDTH);
  const all = series.flatMap((s) => s.points);
  const hasPoints = all.length > 0;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const updateWidth = (measured: number) => {
      if (measured > 0) setWidth(Math.max(200, Math.round(measured)));
    };
    const measure = () => updateWidth(svg.getBoundingClientRect().width);
    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(([entry]) => updateWidth(entry.contentRect.width));
    observer.observe(svg);
    return () => observer.disconnect();
  }, [hasPoints]);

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

  const x = (t: number) => PAD.left + ((t - tMin) / Math.max(1, tMax - tMin)) * (width - PAD.left - PAD.right);
  const y = (p: number) => PAD.top + (1 - (p - pMin) / Math.max(1, pMax - pMin)) * (HEIGHT - PAD.top - PAD.bottom);

  const yTicks = Array.from({ length: 4 }, (_, i) => pMin + ((pMax - pMin) * i) / 3);
  const days = historyByDay(series);
  // Reduce las etiquetas, no las observaciones: la tabla queda completa y ningún día se rotula dos veces.
  const tickCount = Math.min(days.length, Math.max(2, Math.min(6, Math.floor((width - PAD.left - PAD.right) / 72) + 1)));
  const tickStep = (days.length - 1) / Math.max(1, tickCount - 1);
  const xTicks = Array.from({ length: tickCount }, (_, i) => days[Math.round(i * tickStep)].observedAt)
    // Dos días seguidos pueden quedar muy juntos si hay poca historia: se rotula el más reciente.
    .reduceRight<string[]>((kept, tick) => {
      const tooClose = kept.length > 0 && x(Date.parse(kept[0])) - x(Date.parse(tick)) < LABEL_GAP;
      return tooClose ? kept : [tick, ...kept];
    }, []);

  return (
    <figure className="chart">
      <svg ref={svgRef} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label="Gráfico del historial de precios por oferta">
        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} className="chart-grid" />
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
              <polyline points={path} fill="none" stroke={color} strokeWidth={2.5} strokeDasharray={DASHES[i % DASHES.length]} strokeLinejoin="round" />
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
              <svg className="legend-swatch" viewBox="0 0 28 12" aria-hidden="true">
                <line x1="1" x2="27" y1="6" y2="6" stroke={COLORS[i % COLORS.length]} strokeWidth={2.5} strokeDasharray={DASHES[i % DASHES.length]} />
              </svg>
              {s.label}
            </li>
          ))}
        </ul>
      </figcaption>
      <details className="chart-table">
        <summary>Ver datos del historial en tabla</summary>
        <div className="table-wrap">
          <table aria-label="Historial de precios por día">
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
              {days.map((day) => (
                <tr key={day.observedAt}>
                  <th scope="row">{formatShortDate(day.observedAt)}</th>
                  {series.map((s) => {
                    const price = day.prices[s.id];
                    return <td key={s.id}>{price === undefined ? '—' : formatCLP(price)}</td>;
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
