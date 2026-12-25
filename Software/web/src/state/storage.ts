import { createSeedData } from '@cotizador/shared/data/seed';
import { normalizeQuote } from '@cotizador/shared/domain/quote';
import { createInitialState, type AppState } from './reducer';
import { isCatalogData } from '@cotizador/shared/validation';

/**
 * Guardado en el navegador. Cada parte tiene su clave: un catálogo dañado o de otra versión
 * no se lleva la lista de la persona, que seguirá aquí cuando el catálogo venga de la API.
 *
 * Las claves llevan versión: si cambia la forma de una parte, se incrementa la suya y se descarta lo antiguo.
 */
export const STORAGE_KEYS = {
  quote: 'cotizador-figuras-chile:quote:v1',
  catalog: 'cotizador-figuras-chile:catalog:v1',
  operator: 'cotizador-figuras-chile:operator:v1',
} as const;

export type Slice = keyof typeof STORAGE_KEYS;

/** Clave única de la versión anterior, que guardaba juntos la lista, el catálogo y la sesión. */
const LEGACY_KEY = 'cotizador-figuras-chile:v1';

/** Lo que se guarda de una parte; `null` si está en su valor inicial y no hay nada que guardar. */
export function storedValue(slice: Slice, state: Partial<AppState>): unknown {
  switch (slice) {
    case 'quote':
      return state.quote?.length ? state.quote : null;
    case 'catalog':
      return state.catalogEdited ? state.data : null;
    case 'operator':
      return state.operator || null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** Guarda una parte. Devuelve `false` si el navegador no lo permite (sin espacio o almacenamiento bloqueado). */
export function saveSlice(slice: Slice, value: unknown): boolean {
  return write(STORAGE_KEYS[slice], value);
}

/**
 * Pasa a su clave la lista que guardó la versión anterior y borra la antigua, salvo que no se pueda guardar.
 * El catálogo no se rescata: se guardaba siempre, así que no se sabe si tenía cambios o era el ejemplo de entonces.
 */
function migrateLegacyQuote(): void {
  const legacy = read(LEGACY_KEY) as { quote?: unknown } | null;
  const quote = normalizeQuote(legacy?.quote);
  const pending = quote.length > 0 && read(STORAGE_KEYS.quote) === null;
  if (!pending || saveSlice('quote', quote)) write(LEGACY_KEY, null);
}

/** Lee una parte. Si falta o está dañada, devuelve su valor inicial; las demás no se ven afectadas. */
export function loadSlice(slice: Slice): Partial<AppState> {
  const stored = read(STORAGE_KEYS[slice]);
  switch (slice) {
    case 'quote':
      return { quote: normalizeQuote(stored) };
    case 'catalog':
      return isCatalogData(stored) ? { data: stored, catalogEdited: true } : { data: createSeedData(), catalogEdited: false };
    case 'operator':
      return { operator: stored === true };
  }
}

export function loadState(): AppState {
  migrateLegacyQuote();
  return { ...createInitialState(), ...loadSlice('quote'), ...loadSlice('catalog'), ...loadSlice('operator') };
}
