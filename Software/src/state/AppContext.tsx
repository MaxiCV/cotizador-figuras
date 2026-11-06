import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import { createInitialState, reducer, type Action, type AppState } from './reducer';
import { isCatalogData } from './validation';
import { clampQuantity } from '../domain/quote';

/** Clave versionada: si cambia la forma de los datos, se incrementa y se descarta lo antiguo. */
export const STORAGE_KEY = 'cotizador-figuras-chile:v1';

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !isCatalogData(parsed.data) || !Array.isArray(parsed.quote)) return createInitialState();
    const seen = new Set<string>();
    const quote = parsed.quote.filter((item) => {
      if (!item || typeof item.offerId !== 'string' || typeof item.quantity !== 'number' || !Number.isFinite(item.quantity) || seen.has(item.offerId) || !parsed.data!.offers.some((o) => o.id === item.offerId)) return false;
      seen.add(item.offerId);
      return true;
    }).map((item) => ({ offerId: item.offerId, quantity: clampQuantity(item.quantity) }));
    return { data: parsed.data, quote, operator: parsed.operator === true };
  } catch {
    return createInitialState();
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<Action>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Almacenamiento lleno o deshabilitado: el prototipo sigue funcionando en memoria.
    }
  }, [state]);

  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return ctx;
}
