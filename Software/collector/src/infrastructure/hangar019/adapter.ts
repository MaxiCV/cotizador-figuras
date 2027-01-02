import { PageError, type PageFetcher, type SourceAdapter } from '../../application/ports.ts';
import { parseListingPage, parseProductPage } from './parser.ts';

const SITE = 'https://www.hangar019.cl';

/** Una categoría, sin parámetros: `robots.txt` no permite el buscador ni cambiar el orden o la cantidad. */
const CATEGORY_PATH = /^\/\d+-[a-z0-9-]+$/;

/** Lee Hangar 019: recorre sus categorías y abre las fichas, que informan el stock de cada sucursal. */
export function createHangar019Adapter(pages: PageFetcher): SourceAdapter {
  return {
    source: 'hangar019',

    async *scan(listingPath) {
      if (!CATEGORY_PATH.test(listingPath)) {
        throw new PageError(listingPath, 'no es una categoría de la tienda, como /149-real-grade-rg.');
      }
      const category = SITE + listingPath;
      const seen = new Set<string>();
      let total = Infinity;
      for (let number = 1; seen.size < total; number += 1) {
        const url = number === 1 ? category : `${category}?p=${number}`;
        const page = parseListingPage(await pages.fetch(url), url);
        total = page.total;
        const added = page.listings.filter((listing) => !seen.has(listing.publicationId));
        // Si la paginación dejara de avanzar, este recorrido no terminaría nunca.
        if (added.length === 0) {
          throw new PageError(url, `repite publicaciones: se leyeron ${seen.size} de ${total}.`);
        }
        for (const listing of added) {
          seen.add(listing.publicationId);
          yield listing;
        }
      }
    },

    async read(listing) {
      return parseProductPage(await pages.fetch(listing.url), listing);
    },
  };
}
