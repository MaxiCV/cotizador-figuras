import type { CSSProperties, ReactNode } from 'react';
import type { Reference } from '@cotizador/shared/api';
import type { Availability, StoreKind } from '@cotizador/shared/types';

/** Por identificador, para que renombrar una línea no cambie su color. */
const LINE_COLORS: Partial<Record<string, string>> = {
  lego: 'var(--line-lego)',
  gundam: 'var(--line-gundam)',
  anime: 'var(--line-anime)',
  funko: 'var(--line-funko)',
  transformers: 'var(--line-transformers)',
};

/**
 * Imagen de reemplazo: el prototipo no usa fotos ni logotipos de terceros.
 * Una línea que no conoce, como las que agregue el operador, muestra una figura genérica de color neutro.
 */
export function ProductThumb({ line, label, size = 'md' }: { line: Reference; label: string; size?: 'md' | 'lg' }) {
  const color = LINE_COLORS[line.id];
  return (
    <div className={`thumb thumb-${size}`} style={{ '--line-color': color ?? 'var(--line-other)' } as CSSProperties} role="img" aria-label={`Imagen ilustrativa de ${label}`}>
      <svg viewBox="0 0 200 140" className="toy-art" aria-hidden="true">
        <ellipse cx="100" cy="126" rx="58" ry="7" fill="currentColor" opacity=".12" />
        {line.id === 'lego' ? <g fill="currentColor"><path d="m47 65 66-25 43 24-66 27z" opacity=".8" /><path d="M47 65v38l43 24V91z" opacity=".55" /><path d="m90 91 66-27v38l-66 25z" /><ellipse cx="82" cy="57" rx="13" ry="6" /><ellipse cx="118" cy="43" rx="13" ry="6" /><ellipse cx="111" cy="74" rx="13" ry="6" /><ellipse cx="146" cy="60" rx="13" ry="6" /></g> : line.id === 'gundam' || line.id === 'transformers' ? <g stroke="currentColor" strokeWidth="3" strokeLinejoin="round"><path d="M77 48 67 18l33 23 33-23-10 30" fill="none" /><path d="M76 41h48v34l-24 11-24-11z" fill="currentColor" opacity=".85" /><path d="M80 80h40l10 32H70z" fill="currentColor" opacity=".65" /><path d="m68 78-19 6-8 29 17 5zM132 78l19 6 8 29-17 5zM79 113l-7 12h23v-12M105 113v12h23l-7-12" fill="currentColor" opacity=".4" /><path d="M84 54h12m8 0h12" stroke="white" /><path d="m94 69 6-6 6 6" fill="none" stroke="white" /></g> : <g fill="currentColor"><path d="M66 97q0-35 34-35t34 35l-5 22H71z" opacity=".6" /><rect x="60" y="24" width="80" height="62" rx={line.id === 'funko' ? 18 : 30} opacity=".9" />{color && <path d="m60 45 8-25 33-8 35 13 7 25-23-18-20 14-12-14z" />}<circle cx="81" cy="57" r="7" fill="white" /><circle cx="119" cy="57" r="7" fill="white" /><path d="M75 113h21v13H71zM104 113h21l4 13h-25z" /><path d="m67 91-18 23 12 7 18-22m54-8 18 23-12 7-18-22" opacity=".5" /></g>}
      </svg>
      <span className="thumb-line">{line.name}</span>
    </div>
  );
}

/**
 * Disponibilidad: solo se etiqueta cuando la tienda informa stock.
 * Si no lo informa, se muestra solo el precio (sin etiqueta).
 * Las ofertas agotadas no llegan a mostrarse.
 */
export function AvailabilityBadge({ availability }: { availability: Availability }) {
  if (availability === 'in_stock') return <span className="tag tag-ok">Disponible</span>;
  return (
    <span className="muted" title="La tienda no informa stock">
      —<span className="visually-hidden">La tienda no informa stock</span>
    </span>
  );
}

export function StoreKindTag({ kind }: { kind: StoreKind }) {
  return <span className={`tag ${kind === 'multitienda' ? 'tag-multi' : 'tag-spec'}`}>{kind === 'multitienda' ? 'Multitienda' : 'Especializada'}</span>;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

interface LoadStatusProps {
  query: { error: Error | null; refetch: () => unknown };
  /** Mientras llega la respuesta: «Cargando tiendas…». */
  loading: string;
  /** Si no llegó: «No se pudieron cargar las tiendas». */
  failed: string;
}

/** Ocupa el lugar de los datos que todavía no hay: avisa que vienen en camino, o por qué no llegaron. */
export function LoadStatus({ query, loading, failed }: LoadStatusProps) {
  if (!query.error) {
    return (
      <p className="loading" role="status">
        {loading}
      </p>
    );
  }
  return (
    <div className="empty" role="alert">
      <h2>{failed}</h2>
      <p>{query.error.message}</p>
      <button type="button" className="btn" onClick={() => query.refetch()}>
        Reintentar
      </button>
    </div>
  );
}
