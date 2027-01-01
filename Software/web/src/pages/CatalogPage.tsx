import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import type { CatalogEntry, CatalogOptions, Reference } from '@cotizador/shared/api';
import {
  EMPTY_FILTERS,
  dropUnknownFilters,
  filtersFromParams,
  filtersToParams,
  pageFromParams,
  type CatalogFilters,
  type SortOrder,
} from '@cotizador/shared/domain/filters';
import { formatCLP } from '@cotizador/shared/domain/format';
import { catalogQuery } from '../api/queries';
import { Pagination } from '../components/Pagination';
import { EmptyState, LoadStatus, ProductThumb } from '../components/ui';

/** Pausa al escribir, en milisegundos, tras la que se busca. Sin ella, cada tecla sería una consulta a la API. */
const TYPING_PAUSE = 300;

type FieldValue = string | number | null;
const toText = (value: FieldValue) => String(value ?? '');

interface DraftInputProps<T> extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'onBlur' | 'onKeyDown'> {
  /** Valor del filtro según la URL. */
  value: T;
  /** Convierte lo escrito en el valor del filtro. */
  parse: (text: string) => T;
  onCommit: (value: T) => void;
}

/**
 * Campo de filtro que muestra lo que se escribe, no lo que dice la URL. El filtro se aplica al hacer una pausa,
 * presionar Enter o salir del campo. Al salir muestra el valor que se aplicó.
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

  const commit = () => {
    const next = parse(draft);
    if (next === committed.current) return;
    committed.current = next;
    onCommit(next);
  };
  const commitAfterPause = useEffectEvent(commit);
  useEffect(() => {
    const pause = setTimeout(() => commitAfterPause(), TYPING_PAUSE);
    return () => clearTimeout(pause);
  }, [draft]);

  return (
    <input
      {...props}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit();
      }}
      onBlur={(event) => {
        // Un número a medias («1e») se lee como vacío, así que React no ve nada que borrar.
        if (event.target.validity.badInput) event.target.value = '';
        commit();
        setDraft(toText(committed.current));
      }}
    />
  );
}

const parseText = (text: string) => text;
const parsePrice = (text: string) => (text.trim() === '' ? null : Math.max(0, Math.round(Number(text)) || 0));

interface FilterSelectProps {
  id: string;
  label: string;
  /** Opción que no filtra: «Todos» o «Todas». */
  all: string;
  value: string;
  /** Faltan hasta que llega la primera respuesta. */
  options: Reference[] | undefined;
  onSelect: (value: string) => void;
}

function FilterSelect({ id, label, all, value, options, onSelect }: FilterSelectProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} disabled={!options} onChange={(event) => onSelect(event.target.value)}>
        <option value="">{all}</option>
        {options?.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Las marcas y las franquicias son solo texto: su nombre las identifica. */
const fromNames = (names?: string[]) => names?.map((name) => ({ id: name, name }));

function ProductCard({ product }: { product: CatalogEntry }) {
  const { offerCount, storeCount } = product;
  return (
    <li className="card product-card">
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
          <span className="muted">Desde</span> <strong>{formatCLP(product.lowestPrice)}</strong>
        </p>
        <p className="muted small">
          {offerCount} {offerCount === 1 ? 'oferta' : 'ofertas'} en {storeCount} {storeCount === 1 ? 'tienda' : 'tiendas'}
        </p>
      </div>
    </li>
  );
}

interface NoProductsProps {
  /** Resultados de todas las páginas. */
  total: number;
  hasFilters: boolean;
  onClear: () => void;
  firstPage: string;
}

/** Por qué no hay productos a la vista y cómo seguir. */
function NoProducts({ total, hasFilters, onClear, firstPage }: NoProductsProps) {
  if (total > 0) {
    return (
      <EmptyState title="Esta página no tiene productos">
        <Link to={firstPage} className="btn">
          Ir a la primera página
        </Link>
      </EmptyState>
    );
  }
  if (!hasFilters) return <EmptyState title="Todavía no hay productos publicados" />;
  return (
    <EmptyState title="No hay productos que coincidan">
      <p>Prueba con otra búsqueda o quita algunos filtros.</p>
      <button type="button" className="btn" onClick={onClear}>
        Limpiar búsqueda y filtros
      </button>
    </EmptyState>
  );
}

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const requested = filtersFromParams(params);
  const page = pageFromParams(params);
  const query = useQuery(catalogQuery(requested, page));
  const { data } = query;
  const resultsTitle = useRef<HTMLHeadingElement>(null);

  // Llegan con cada respuesta. Se guardan las últimas para poder cambiar los filtros aunque una búsqueda falle.
  const [options, setOptions] = useState<CatalogOptions>();
  if (data && data.filters !== options) setOptions(data.filters);
  const filters = options ? dropUnknownFilters(requested, options) : requested;
  const hasFilters = filtersToParams(filters).toString() !== '';

  /** Cualquier cambio en la búsqueda vuelve a la primera página. */
  const update = (patch: Partial<CatalogFilters>) => {
    setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  };
  const clear = () => setParams(filtersToParams(EMPTY_FILTERS));

  const linkToPage = (target: number) => {
    const search = filtersToParams(filters);
    if (target > 1) search.set('pagina', String(target));
    return `/?${search}`;
  };
  /** Los enlaces de página están al final de la lista: al usarlos se vuelve a su inicio. */
  const showResults = () => {
    resultsTitle.current?.scrollIntoView();
    resultsTitle.current?.focus({ preventScroll: true });
  };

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
            <FilterSelect
              id="f-type"
              label="Tipo de producto"
              all="Todos"
              value={filters.type}
              options={options?.types}
              onSelect={(type) => update({ type })}
            />
            <FilterSelect
              id="f-brand"
              label="Marca"
              all="Todas"
              value={filters.brand}
              options={fromNames(options?.brands)}
              onSelect={(brand) => update({ brand })}
            />
            <FilterSelect
              id="f-franchise"
              label="Franquicia"
              all="Todas"
              value={filters.franchise}
              options={fromNames(options?.franchises)}
              onSelect={(franchise) => update({ franchise })}
            />
            <FilterSelect
              id="f-store"
              label="Tienda"
              all="Todas"
              value={filters.store}
              options={options?.stores}
              onSelect={(store) => update({ store })}
            />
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
            <button type="button" className="btn btn-ghost" onClick={clear} disabled={!hasFilters}>
              Limpiar filtros
            </button>
          </div>
        </details>

        <section aria-labelledby="results-title" aria-busy={query.isPlaceholderData} className="results">
          <div className="results-head">
            <h2 id="results-title" ref={resultsTitle} tabIndex={-1} aria-live="polite">
              {data ? `${data.total} ${data.total === 1 ? 'producto' : 'productos'}` : 'Productos'}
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

          {!data ? (
            <LoadStatus query={query} loading="Cargando catálogo…" failed="No se pudo cargar el catálogo" />
          ) : data.products.length === 0 ? (
            <NoProducts total={data.total} hasFilters={hasFilters} onClear={clear} firstPage={linkToPage(1)} />
          ) : (
            <>
              <ul className="product-grid">
                {data.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </ul>
              <Pagination
                page={page}
                pageCount={Math.ceil(data.total / data.pageSize)}
                linkTo={linkToPage}
                onChange={showResults}
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
