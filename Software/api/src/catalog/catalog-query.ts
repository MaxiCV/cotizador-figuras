import { isSortOrder } from '@cotizador/shared/domain/filters';
import { AppError } from '../http/app-error.ts';
import type { CatalogSearch } from './product.repository.ts';

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100;

type Query = Record<string, unknown>;

const invalid = (name: string) => new AppError('solicitud-invalida', `El parámetro «${name}» no es válido.`);

/** Un parámetro ausente vale lo mismo que uno vacío. Si se repite en la dirección llega como lista, y se rechaza. */
function text(query: Query, name: string): string {
  const value = query[name] ?? '';
  if (typeof value !== 'string') throw invalid(name);
  return value;
}

function integer(query: Query, name: string, min: number, max = Number.MAX_SAFE_INTEGER): number | null {
  const value = text(query, name);
  if (value === '') return null;
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < min || number > max) throw invalid(name);
  return number;
}

/** Lee los parámetros de `GET /products`. Rechaza los mal formados; los desconocidos no cuentan. */
export function parseCatalogQuery(query: Query): CatalogSearch {
  const sort = text(query, 'sort') || 'relevancia';
  if (!isSortOrder(sort)) throw invalid('sort');
  return {
    q: text(query, 'q'),
    type: text(query, 'type'),
    brand: text(query, 'brand'),
    franchise: text(query, 'franchise'),
    store: text(query, 'store'),
    minPrice: integer(query, 'minPrice', 0),
    maxPrice: integer(query, 'maxPrice', 0),
    sort,
    page: integer(query, 'page', 1) ?? 1,
    pageSize: integer(query, 'pageSize', 1, MAX_PAGE_SIZE) ?? DEFAULT_PAGE_SIZE,
  };
}
