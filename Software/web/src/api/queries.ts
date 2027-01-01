import { keepPreviousData, QueryClient, queryOptions } from '@tanstack/react-query';
import type { CatalogPage, OfferDetail, OfferHistory, ProductDetail } from '@cotizador/shared/api';
import type { CatalogFilters } from '@cotizador/shared/domain/filters';
import type { Branch, Store } from '@cotizador/shared/types';
import { get, type ApiError } from './client';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
  }
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Al volver a una pantalla se ve de inmediato lo que ya se pidió. Pasado un minuto, además se actualiza.
        staleTime: 60_000,
        // Un corte breve no se alcanza a notar. Si la API dijo que algo no existe, insistir no cambia la respuesta.
        retry: (failures, error) => failures < 1 && error.code !== 'no-encontrado',
        retryDelay: 500,
        // El modo habitual espera a tener Internet: sin ella no consultaría ni siquiera una API del mismo equipo.
        networkMode: 'always',
      },
    },
  });
}

/*
 * Una consulta por cada cosa que muestra una pantalla. La clave identifica la respuesta guardada:
 * dos componentes que piden lo mismo la comparten.
 */

export function catalogQuery(filters: CatalogFilters, page: number) {
  const params = new URLSearchParams();
  // Los filtros se llaman igual que los parámetros de la API. Uno vacío no se envía.
  for (const [name, value] of Object.entries({ ...filters, page })) {
    if (value !== '' && value !== null) params.set(name, String(value));
  }
  return queryOptions({
    queryKey: ['products', params.toString()],
    queryFn: ({ signal }) => get<CatalogPage>(`/products?${params}`, signal),
    // Los resultados anteriores siguen a la vista mientras llegan los nuevos.
    placeholderData: keepPreviousData,
  });
}

/** Un producto y sus ofertas publicadas, de menor a mayor precio. */
export const productQuery = (productId: string) =>
  queryOptions({
    queryKey: ['product', productId],
    queryFn: async ({ signal }) => {
      const path = `/products/${encodeURIComponent(productId)}`;
      const [product, { offers }] = await Promise.all([
        get<ProductDetail>(path, signal),
        get<{ offers: OfferDetail[] }>(`${path}/offers`, signal),
      ]);
      return { product, offers };
    },
  });

/** Historiales de varias ofertas, en el mismo orden. */
export const historiesQuery = (offerIds: string[]) =>
  queryOptions({
    queryKey: ['histories', ...offerIds],
    queryFn: ({ signal }) => Promise.all(offerIds.map((id) => get<OfferHistory>(`/offers/${id}/history`, signal))),
  });

export type DirectoryEntry = Store & { branches: Branch[] };

/** Todas las tiendas, cada una con sus sucursales. */
export const directoryQuery = queryOptions({
  queryKey: ['directory'],
  queryFn: async ({ signal }): Promise<DirectoryEntry[]> => {
    const { stores } = await get<{ stores: Store[] }>('/stores', signal);
    return Promise.all(
      stores.map(async (store) => {
        const { branches } = await get<{ branches: Branch[] }>(`/stores/${store.id}/branches`, signal);
        return { ...store, branches };
      }),
    );
  },
});
