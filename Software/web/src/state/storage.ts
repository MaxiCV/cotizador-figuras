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

/** Guarda una parte. Devuelve `false` si el navegador no lo permite (sin espacio o almacenamiento bloqueado). */
export function saveSlice(slice: Slice, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(STORAGE_KEYS[slice]);
    else localStorage.setItem(STORAGE_KEYS[slice], JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function read(slice: Slice): unknown {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS[slice]) ?? 'null');
  } catch {
    return null;
  }
}

/** Lee una parte. Si falta o está dañada, devuelve su valor inicial; las demás no se ven afectadas. */
export function loadSlice(slice: Slice): Partial<AppState> {
  const stored = read(slice);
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
  return { ...createInitialState(), ...loadSlice('quote'), ...loadSlice('catalog'), ...loadSlice('operator') };
}
