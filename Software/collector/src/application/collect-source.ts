import type { RunStatus } from '@cotizador/shared/types';
import type { Listing, SourceOffer } from '../domain/listing.ts';
import { AccessDeniedError, PageError, type Clock, type SourceAdapter } from './ports.ts';

/** Una oferta y el momento en que se leyó. */
export interface ObservedOffer extends SourceOffer {
  /** Fecha ISO 8601. */
  observedAt: string;
}

/** Resultado de recorrer una tienda. */
export interface Collection {
  source: string;
  startedAt: string;
  finishedAt: string;
  /** `parcial` si hubo errores; `fallida` si además no se leyó ninguna oferta. */
  status: RunStatus;
  /** Un motivo por cada página que no se pudo leer. */
  errors: string[];
  listings: Listing[];
  offers: ObservedOffer[];
}

export interface CollectOptions {
  /** Listados que se recorren, en orden. */
  route: string[];
  /** Máximo de fichas que se abren. Sin él, se abren todas. */
  limit?: number;
}

/** Con esta cantidad de fallas seguidas, el problema es la tienda y no una página: se deja de insistir. */
const MAX_FAILURES_IN_A_ROW = 3;

/** Recorre los listados de una tienda y lee la ficha de cada publicación, sin guardar nada. */
export async function collectSource(
  adapter: SourceAdapter,
  clock: Clock,
  { route, limit }: CollectOptions,
): Promise<Collection> {
  const startedAt = clock.now().toISOString();
  const listings = new Map<string, Listing>();
  const offers: ObservedOffer[] = [];
  const errors: string[] = [];
  let failuresInARow = 0;
  let stopped = false;

  /** Una página que falla se anota y no impide leer las demás, salvo que haya que detenerse. */
  async function attempt(step: () => Promise<void>): Promise<void> {
    try {
      await step();
      failuresInARow = 0;
    } catch (error) {
      if (!(error instanceof PageError)) throw error; // Es una falla del recolector, no de la tienda.
      errors.push(error.message);
      failuresInARow += 1;
      stopped = error instanceof AccessDeniedError || failuresInARow === MAX_FAILURES_IN_A_ROW;
    }
  }

  for (const path of route) {
    if (stopped) break;
    await attempt(async () => {
      // La misma publicación puede estar en varios listados.
      for await (const listing of adapter.scan(path)) listings.set(listing.publicationId, listing);
    });
  }

  for (const listing of [...listings.values()].slice(0, limit)) {
    if (stopped) break;
    await attempt(async () => {
      const read = await adapter.read(listing);
      const observedAt = clock.now().toISOString();
      offers.push(...read.map((offer) => ({ ...offer, observedAt })));
    });
  }

  return {
    source: adapter.source,
    startedAt,
    finishedAt: clock.now().toISOString(),
    status: errors.length === 0 ? 'ok' : offers.length > 0 ? 'parcial' : 'fallida',
    errors,
    listings: [...listings.values()],
    offers,
  };
}
