import type { Branch, CatalogData, QuoteItem, Store } from '../types';
import { createSeedData } from '../data/seed';
import { clampQuantity } from '../domain/quote';
import { isOfferPublishable } from '../domain/publication';

export interface AppState {
  data: CatalogData;
  quote: QuoteItem[];
  /** Acceso de operador simulado: NO es autenticación real. */
  operator: boolean;
}

export type Action =
  | { type: 'quote/add'; offerId: string }
  | { type: 'quote/setQuantity'; offerId: string; quantity: number }
  | { type: 'quote/remove'; offerId: string }
  | { type: 'quote/clear' }
  | { type: 'operator/set'; value: boolean }
  | { type: 'store/upsert'; store: Store }
  | { type: 'store/delete'; storeId: string }
  | { type: 'branch/upsert'; branch: Branch }
  | { type: 'branch/delete'; branchId: string }
  | { type: 'match/confirm'; offerId: string; productId: string }
  | { type: 'match/reject'; offerId: string }
  | { type: 'reset' };

export function createInitialState(): AppState {
  return { data: createSeedData(), quote: [], operator: false };
}

function upsert<T extends { id: string }>(list: T[], value: T): T[] {
  return list.some((x) => x.id === value.id) ? list.map((x) => (x.id === value.id ? value : x)) : [...list, value];
}

export function reducer(state: AppState, action: Action): AppState {
  if (/^(store|branch|match)\//.test(action.type) && !state.operator) return state;
  switch (action.type) {
    case 'quote/add': {
      const offer = state.data.offers.find((item) => item.id === action.offerId);
      if (!offer || !isOfferPublishable(offer, state.data)) return state;
      const existing = state.quote.find((i) => i.offerId === action.offerId);
      const quote = existing
        ? state.quote.map((i) => (i.offerId === action.offerId ? { ...i, quantity: clampQuantity(i.quantity + 1) } : i))
        : [...state.quote, { offerId: action.offerId, quantity: 1 }];
      return { ...state, quote };
    }
    case 'quote/setQuantity':
      return {
        ...state,
        quote: state.quote.map((i) => (i.offerId === action.offerId ? { ...i, quantity: clampQuantity(action.quantity) } : i)),
      };
    case 'quote/remove':
      return { ...state, quote: state.quote.filter((i) => i.offerId !== action.offerId) };
    case 'quote/clear':
      return { ...state, quote: [] };
    case 'operator/set':
      return { ...state, operator: action.value };
    case 'store/upsert':
      return { ...state, data: { ...state.data, stores: upsert(state.data.stores, action.store) } };
    case 'store/delete': {
      // Las ofertas de la tienda se conservan (historial), pero dejan de publicarse.
      const branchIds = new Set(state.data.branches.filter((b) => b.storeId === action.storeId).map((b) => b.id));
      return {
        ...state,
        data: {
          ...state.data,
          stores: state.data.stores.filter((s) => s.id !== action.storeId),
          branches: state.data.branches.filter((b) => !branchIds.has(b.id)),
        },
      };
    }
    case 'branch/upsert': {
      const existing = state.data.branches.find((b) => b.id === action.branch.id);
      if (!state.data.stores.some((s) => s.id === action.branch.storeId)) return state;
      if (existing && existing.storeId !== action.branch.storeId) return state;
      return { ...state, data: { ...state.data, branches: upsert(state.data.branches, action.branch) } };
    }
    case 'branch/delete':
      return { ...state, data: { ...state.data, branches: state.data.branches.filter((b) => b.id !== action.branchId) } };
    case 'match/confirm':
      if (!state.data.products.some((p) => p.id === action.productId)) return state;
      return {
        ...state,
        data: {
          ...state.data,
          offers: state.data.offers.map((o) =>
            o.id === action.offerId ? { ...o, productId: action.productId, matchStatus: 'confirmed' as const } : o,
          ),
        },
      };
    case 'match/reject':
      return {
        ...state,
        data: {
          ...state.data,
          offers: state.data.offers.map((o) => (o.id === action.offerId ? { ...o, matchStatus: 'rejected' as const } : o)),
        },
      };
    case 'reset':
      return createInitialState();
    default:
      return state;
  }
}
