import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useApp } from '../state/AppContext';
import {
  EMPTY_FILTERS,
  buildFacets,
  filterProducts,
  filtersFromParams,
  filtersToParams,
  type CatalogFilters,
  type SortOrder,
} from '../domain/filters';
import { formatCLP } from '../domain/format';
import { EmptyState, ProductThumb } from '../components/ui';

export function CatalogPage() {
  const { state } = useApp();
  const { data } = state;
  const [params, setParams] = useSearchParams();
  const filters = filtersFromParams(params);
  const facets = useMemo(() => buildFacets(data), [data]);
  const results = filterProducts(data, filters);

  const update = (patch: Partial<CatalogFilters>) => {
    setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  };
  const parsePrice = (value: string) => (value.trim() === '' ? null : Math.max(0, Math.round(Number(value)) || 0));
  const hasFilters = params.toString() !== '';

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
        <input
          id="q"
          type="search"
          placeholder="Buscar por nombre, marca, franquicia o modelo (p. ej., RX-78-2)"
          value={filters.q}
          onChange={(e) => update({ q: e.target.value })}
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
              <input
                id="f-min"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="Mínimo"
                value={filters.minPrice ?? ''}
                onChange={(e) => update({ minPrice: parsePrice(e.target.value) })}
              />
              <span aria-hidden="true">–</span>
              <label htmlFor="f-max" className="visually-hidden">
                Precio máximo
              </label>
              <input
                id="f-max"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="Máximo"
                value={filters.maxPrice ?? ''}
                onChange={(e) => update({ maxPrice: parsePrice(e.target.value) })}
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
