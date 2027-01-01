import type { Branch, CatalogData, Offer, QuoteItem, Store } from '@cotizador/shared/types';
import { createSeedData } from '@cotizador/shared/data/seed';
import { addOffer, removeOffer, setQuantity } from '@cotizador/shared/domain/quote';
import { accepted, rejected, validateBranch, validateStore, type Result } from '@cotizador/shared/validation';

export interface AppState {
  data: CatalogData;
  /** El operador modificó el ejemplo. Mientras sea falso, `data` es la semilla vigente y no se guarda. */
  catalogEdited: boolean;
  quote: QuoteItem[];
  /** Acceso de operador simulado: NO es autenticación real. */
  operator: boolean;
}

/** Cambios del operador al catálogo. */
export type CatalogEdit =
  | { type: 'store/upsert'; store: Store }
  | { type: 'store/delete'; storeId: string }
  | { type: 'branch/upsert'; branch: Branch }
  | { type: 'branch/delete'; branchId: string }
  | { type: 'match/confirm'; offerId: string; productId: string }
  | { type: 'match/reject'; offerId: string };

export type Action =
  | { type: 'quote/add'; offerId: string }
  | { type: 'quote/setQuantity'; offerId: string; quantity: number }
  | { type: 'quote/remove'; offerId: string }
  | { type: 'quote/clear' }
  | { type: 'operator/set'; value: boolean }
  | CatalogEdit
  | { type: 'reset' }
  /** Otra pestaña cambió lo guardado: se adopta tal cual. */
  | { type: 'hydrate'; patch: Partial<AppState> };

export function createInitialState(): AppState {
  return { data: createSeedData(), catalogEdited: false, quote: [], operator: false };
}

/**
 * Responde si un cambio del operador se puede aplicar y, si no, por qué. El reductor ignora los que
 * se rechazan y la pantalla muestra esta misma respuesta, así que nunca anuncia algo que no ocurrió.
 */
export function checkEdit({ data, operator }: AppState, edit: CatalogEdit): Result {
  if (!operator) return rejected('Entra a la demostración para modificar el catálogo.');
  const exists = (list: { id: string }[], id: string) => list.some((x) => x.id === id);

  switch (edit.type) {
    case 'store/upsert':
      return validateStore(edit.store);
    case 'store/delete':
      return exists(data.stores, edit.storeId) ? accepted : rejected('Esa tienda ya no está registrada.');
    case 'branch/upsert': {
      const valid = validateBranch(edit.branch);
      if (!valid.ok) return valid;
      if (!exists(data.stores, edit.branch.storeId)) return rejected('La tienda de esta sucursal ya no está registrada.');
      const current = data.branches.find((b) => b.id === edit.branch.id);
      if (current && current.storeId !== edit.branch.storeId) return rejected('Una sucursal no puede cambiar de tienda.');
      return accepted;
    }
    case 'branch/delete':
      return exists(data.branches, edit.branchId) ? accepted : rejected('Esa sucursal ya no está registrada.');
    case 'match/confirm':
      if (!exists(data.products, edit.productId)) return rejected('Ese producto ya no está en el catálogo.');
      return exists(data.offers, edit.offerId) ? accepted : rejected('Esa oferta ya no está en el catálogo.');
    case 'match/reject':
      return exists(data.offers, edit.offerId) ? accepted : rejected('Esa oferta ya no está en el catálogo.');
  }
}

function upsert<T extends { id: string }>(list: T[], value: T): T[] {
  return list.some((x) => x.id === value.id) ? list.map((x) => (x.id === value.id ? value : x)) : [...list, value];
}

function updateOffer(offers: Offer[], offerId: string, changes: Partial<Offer>): Offer[] {
  return offers.map((o) => (o.id === offerId ? { ...o, ...changes } : o));
}

/** Partes del catálogo que cambia una edición aceptada. */
function applyEdit(data: CatalogData, edit: CatalogEdit): Partial<CatalogData> {
  switch (edit.type) {
    case 'store/upsert':
      return { stores: upsert(data.stores, edit.store) };
    case 'store/delete':
      // Las ofertas de la tienda se conservan (historial), pero dejan de publicarse.
      return {
        stores: data.stores.filter((s) => s.id !== edit.storeId),
        branches: data.branches.filter((b) => b.storeId !== edit.storeId),
      };
    case 'branch/upsert':
      return { branches: upsert(data.branches, edit.branch) };
    case 'branch/delete':
      return { branches: data.branches.filter((b) => b.id !== edit.branchId) };
    case 'match/confirm':
      return { offers: updateOffer(data.offers, edit.offerId, { productId: edit.productId, matchStatus: 'confirmed' }) };
    case 'match/reject':
      return { offers: updateOffer(data.offers, edit.offerId, { matchStatus: 'rejected' }) };
  }
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'quote/add':
      return { ...state, quote: addOffer(state.data, state.quote, action.offerId).items };
    case 'quote/setQuantity':
      return { ...state, quote: setQuantity(state.quote, action.offerId, action.quantity) };
    case 'quote/remove':
      return { ...state, quote: removeOffer(state.quote, action.offerId) };
    case 'quote/clear':
      return { ...state, quote: [] };
    case 'operator/set':
      return { ...state, operator: action.value };
    case 'reset':
      return createInitialState();
    case 'hydrate':
      return { ...state, ...action.patch };
    default:
      // Lo que queda son cambios del operador al catálogo.
      if (!checkEdit(state, action).ok) return state;
      return { ...state, data: { ...state.data, ...applyEdit(state.data, action) }, catalogEdited: true };
  }
}
