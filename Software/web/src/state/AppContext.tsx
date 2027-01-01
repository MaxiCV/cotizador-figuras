import { createContext, useContext, useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { addOffer, type AddResult } from '@cotizador/shared/domain/quote';
import { createQueryClient } from '../api/queries';
import { checkEdit, reducer, type Action, type AppState, type CatalogEdit } from './reducer';
import { loadSlice, loadState, saveSlice, STORAGE_KEYS, storedValue, type Slice } from './storage';
import type { Result } from '@cotizador/shared/validation';

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<Action>;
  /** Agrega una unidad a la cotización y responde qué ocurrió, para anunciarlo tal cual. */
  addToQuote: (offerId: string) => AddResult;
  /** Aplica un cambio del operador al catálogo, o responde por qué se rechaza. */
  editCatalog: (edit: CatalogEdit) => Result;
  /** Partes cuyo último cambio no se pudo guardar: siguen en memoria, pero se pierden al recargar. */
  unsaved: Record<Slice, boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

/**
 * Mantiene una parte del estado al día con su clave: guarda lo que cambia aquí y adopta lo que cambian
 * otras pestañas. Devuelve `true` si el último cambio no se pudo guardar.
 */
function useStoredSlice(slice: Slice, state: AppState, dispatch: Dispatch<Action>): boolean {
  const value = storedValue(slice, state);
  // Lo último que se leyó o se guardó. Si `value` es eso mismo, no hay nada que escribir:
  // así lo que llega de otra pestaña no vuelve a guardarse, y las pestañas no se responden entre sí.
  const synced = useRef(value);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ok = value === synced.current || saveSlice(slice, value);
    if (ok) synced.current = value;
    setFailed(!ok);
  }, [slice, value]);

  useEffect(() => {
    const adopt = (event: StorageEvent) => {
      // `key` es null cuando otra pestaña vació todo el almacenamiento.
      if (event.key !== null && event.key !== STORAGE_KEYS[slice]) return;
      // Se relee en vez de usar `event.newValue`, que puede llegar cuando ya hay algo más reciente guardado.
      const patch = loadSlice(slice);
      synced.current = storedValue(slice, patch);
      dispatch({ type: 'hydrate', patch });
    };
    window.addEventListener('storage', adopt);
    return () => window.removeEventListener('storage', adopt);
  }, [slice, dispatch]);

  return failed;
}

/** Da acceso a lo guardado en este navegador y a las respuestas de la API. */
export function AppProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const unsaved = {
    quote: useStoredSlice('quote', state, dispatch),
    catalog: useStoredSlice('catalog', state, dispatch),
    operator: useStoredSlice('operator', state, dispatch),
  };

  const addToQuote = (offerId: string) => {
    const { result } = addOffer(state.data, state.quote, offerId);
    dispatch({ type: 'quote/add', offerId });
    return result;
  };

  const editCatalog = (edit: CatalogEdit) => {
    dispatch(edit);
    return checkEdit(state, edit);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <AppContext.Provider value={{ state, dispatch, addToQuote, editCatalog, unsaved }}>{children}</AppContext.Provider>
    </QueryClientProvider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return ctx;
}
