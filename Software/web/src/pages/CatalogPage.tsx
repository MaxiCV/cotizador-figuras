import { useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useApp } from '../state/AppContext';
import {
  EMPTY_FILTERS,
  buildFacets,
  dropUnknownFilters,
  filterProducts,
  filtersFromParams,
  filtersToParams,
  type CatalogFilters,
  type SortOrder,
} from '@cotizador/shared/domain/filters';
import { formatCLP } from '@cotizador/shared/domain/format';
import { EmptyState, ProductThumb } from '../components/ui';

type FieldValue = string | number | null;
const toText = (value: FieldValue) => String(value ?? '');

interface DraftInputProps<T> extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'onBlur'> {
  /** Valor del filtro según la URL. */
  value: T;
  /** Convierte lo escrito en el valor del filtro. */
  parse: (text: string) => T;
  onCommit: (value: T) => void;
}

/**
 * Campo de filtro que muestra lo que se escribe, no lo que dice la URL. El router actualiza la URL en una
 * transición: si el campo la siguiera, llegaría tarde a cada tecla y el cursor saltaría al final del texto.
 * Al salir muestra el valor que se aplicó.
 */
function DraftInput<T extends FieldValue>({ value, parse, onCommit, ...props }: DraftInputProps<T>) {
  const [draft, setDraft] = useState(toText(value));
  // Último valor que este campo dejó en la URL. Si la URL trae otro, cambió por fuera (Atrás, limpiar) y se adopta.
  const committed = useRef(value);

  useLayoutEffect(() => {
    if (value === committed.current) return;
    committed.current = value;
    setDraft(toText(value));
  }, [value]);

  return (
    <input
      {...props}
      value={draft}
      onChange={(event) => {
        setDraft(event.target.value);
        committed.current = parse(event.target.value);
        onCommit(committed.current);
      }}
      onBlur={(event) => {
        // Un número a medias («1e») se lee como vacío, así que React no ve nada que borrar.
        if (event.target.validity.badInput) event.target.value = '';
        setDraft(toText(committed.current));
      }}
    />
  );
}

const parseText = (text: string) => text;
const parsePrice = (text: string) => (text.trim() === '' ? null : Math.max(0, Math.round(Number(text)) || 0));

export function CatalogPage() {
  const { state } = useApp();
  const { data } = state;
  const [params, setParams] = useSearchParams();
  const facets = useMemo(() => buildFacets(data), [data]);
  const filters = dropUnknownFilters(filtersFromParams(params), facets, data.stores);
  const results = filterProducts(data, filters);

  const update = (patch: Partial<CatalogFilters>) => {
    setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  };
  const hasFilters = filtersToParams(filters).toString() !== '';

  return (
    <div className="catalog">
      <div className="page-head">
        <h1>Catálogo de figuras y juguetes</h1>
        <p className="lead">
          Compara precios de LEGO, Gundam, anime, Funko y Transformers en tiendas especializadas y multitiendas. Solo se
          comparan variantes equivalentes (misma marca, modelo, escala y edición).
        </p>
      </div>

      <form className="search-bar" role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="q" className="visually-hidden">
          Buscar productos
        </label>
        <DraftInput
          id="q"
          type="search"
          placeholder="Buscar por nombre, marca, franquicia o modelo (p. ej., RX-78-2)"
          value={filters.q}
          parse={parseText}
          onCommit={(q) => update({ q })}
        />
      </form>

      <div className="catalog-layout">
        <details className="filters" open>
          <summary>Filtros</summary>
          <div className="filters-body">
            <div className="field">
              <label htmlFor="f-type">Tipo de producto</label>
              <select id="f-type" value={filters.type} onChange={(e) => update({ type: e.target.value })}>
                <option value="">Todos</option>
                {facets.types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-brand">Marca</label>
              <select id="f-brand" value={filters.brand} onChange={(e) => update({ brand: e.target.value })}>
                <option value="">Todas</option>
                {facets.brands.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-franchise">Franquicia</label>
              <select id="f-franchise" value={filters.franchise} onChange={(e) => update({ franchise: e.target.value })}>
                <option value="">Todas</option>
                {facets.franchises.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-store">Tienda</label>
              <select id="f-store" value={filters.store} onChange={(e) => update({ store: e.target.value })}>
                <option value="">Todas</option>
                {data.stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="field price-range">
              <legend>Rango de precio (CLP)</legend>
              <label htmlFor="f-min" className="visually-hidden">
                Precio mínimo
              </label>
              <DraftInput
                id="f-min"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="Mínimo"
                value={filters.minPrice}
                parse={parsePrice}
                onCommit={(minPrice) => update({ minPrice })}
              />
              <span aria-hidden="true">–</span>
              <label htmlFor="f-max" className="visually-hidden">
                Precio máximo
              </label>
              <DraftInput
                id="f-max"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="Máximo"
                value={filters.maxPrice}
                parse={parsePrice}
                onCommit={(maxPrice) => update({ maxPrice })}
              />
            </fieldset>
            <button type="button" className="btn btn-ghost" onClick={() => setParams(filtersToParams(EMPTY_FILTERS))} disabled={!hasFilters}>
              Limpiar filtros
            </button>
          </div>
        </details>

        <section aria-labelledby="results-title" className="results">
          <div className="results-head">
            <h2 id="results-title" aria-live="polite">
              {results.length} {results.length === 1 ? 'producto' : 'productos'}
            </h2>
            <div className="field inline">
              <label htmlFor="f-sort">Ordenar por</label>
              <select id="f-sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value as SortOrder })}>
                <option value="relevancia">Relevancia</option>
                <option value="precio-asc">Menor precio</option>
                <option value="precio-desc">Mayor precio</option>
                <option value="nombre">Nombre</option>
              </select>
            </div>
          </div>

          {results.length === 0 ? (
            <EmptyState title="No hay productos que coincidan">
              <p>Prueba con otra búsqueda o quita algunos filtros.</p>
              <button type="button" className="btn" onClick={() => setParams(new URLSearchParams())}>
                Limpiar búsqueda y filtros
              </button>
            </EmptyState>
          ) : (
            <ul className="product-grid">
              {results.map(({ product, offers, lowest, storeCount }) => (
                <li key={product.id} className="card product-card">
                  <ProductThumb line={product.line} label={product.name} />
                  <div className="product-card-body">
                    <p className="eyebrow">
                      {product.brand} · {product.franchise}
                    </p>
                    <h3>
                      <Link to={`/producto/${product.id}`} className="stretched">
                        {product.name}
                      </Link>
                    </h3>
                    <p className="price-from">
                      <span className="muted">Desde</span> <strong>{formatCLP(lowest)}</strong>
                    </p>
                    <p className="muted small">
                      {offers.length} {offers.length === 1 ? 'oferta' : 'ofertas'} en {storeCount}{' '}
                      {storeCount === 1 ? 'tienda' : 'tiendas'}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
