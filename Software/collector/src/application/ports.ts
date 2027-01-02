import type { Listing, SourceOffer } from '../domain/listing.ts';

/*
 * Lo que el recolector necesita de afuera, sin decir cómo se consigue. Lo implementa `infrastructure`.
 */

/** Una tienda. Cada una publica a su manera, y eso solo lo sabe su adaptador. */
export interface SourceAdapter {
  /** Identificador de la fuente, como `hangar019`. */
  readonly source: string;
  /** Recorre un listado con todas sus páginas. Recibe su dirección dentro de la tienda, como `/149-real-grade-rg`. */
  scan(listingPath: string): AsyncIterable<Listing>;
  /** Abre la ficha de una publicación y entrega una oferta por cada lugar donde se vende. */
  read(listing: Listing): Promise<SourceOffer[]>;
}

/** Pide páginas a una tienda, de a una y respetando sus límites. */
export interface PageFetcher {
  /** Entrega el HTML. Lanza `PageError` si no lo obtiene y `AccessDeniedError` si la tienda rechaza el acceso. */
  fetch(url: string): Promise<string>;
}

export interface Clock {
  now(): Date;
  sleep(ms: number): Promise<void>;
}

/** Una página no se pudo leer: no llegó, o cambió de estructura. Las demás pueden seguir. */
export class PageError extends Error {
  constructor(url: string, reason: string) {
    super(`${url}: ${reason}`);
  }
}

/** La tienda rechazó el acceso. Hay que detenerse, sin reintentar ni buscar otra vía. */
export class AccessDeniedError extends PageError {}
