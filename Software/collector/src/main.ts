import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { collectSource, type Collection } from './application/collect-source.ts';
import type { PageFetcher, SourceAdapter } from './application/ports.ts';
import { createHangar019Adapter } from './infrastructure/hangar019/adapter.ts';
import { createHttpPageFetcher } from './infrastructure/http/page-fetcher.ts';
import { systemClock } from './infrastructure/system-clock.ts';

/*
 * Entrada del recolector: une las piezas y es el único archivo que lee argumentos y variables de entorno.
 * Por ahora recorre la tienda en seco: muestra lo que leyó y no guarda nada.
 */

/** Tiendas que se pueden leer. Para agregar una, escribe su adaptador y súmalo aquí. */
const adapters = new Map<string | undefined, (pages: PageFetcher) => SourceAdapter>([
  ['hangar019', createHangar019Adapter],
]);

const USAGE = `
Uso: npm run collect -w collector -- --source <tienda> --category <categoría> [--limit <fichas>]

  --source    Tienda: ${[...adapters.keys()].join(', ')}.
  --category  Categoría, como aparece en su dirección: 149-real-grade-rg. Se puede repetir.
  --limit     Máximo de fichas que se abren: 0 lee solo el listado. Sin él, se abren todas.`;

/** Si un argumento falta o no sirve, el error explica cómo se usa el comando. */
function readArguments() {
  try {
    const { source, category, limit } = parseArgs({
      options: {
        source: { type: 'string' },
        category: { type: 'string', multiple: true },
        limit: { type: 'string' },
      },
    }).values;
    const createAdapter = adapters.get(source);
    if (!createAdapter) throw new Error('Indica una tienda conocida con --source.');
    if (!category) throw new Error('Indica al menos una categoría con --category.');
    if (limit !== undefined && !/^\d+$/.test(limit)) throw new Error('--limit debe ser un número entero.');
    return {
      createAdapter,
      route: category.map((name) => `/${name}`),
      limit: limit === undefined ? undefined : Number(limit),
    };
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${USAGE}`);
  }
}

function summarize({ source, status, listings, offers, errors }: Collection): string {
  const soldOut = listings.filter((listing) => listing.soldOut).length;
  const withEan = listings.filter((listing) => listing.ean).length;
  const read = new Set(offers.map((offer) => offer.publicationId)).size;
  const inStock = offers.filter((offer) => offer.availability === 'in_stock').length;
  return [
    `\n${source}: recolección ${status}.`,
    `  Publicaciones: ${listings.length} (${soldOut} agotadas en línea, ${withEan} con código de barras)`,
    `  Fichas leídas: ${read}`,
    `  Ofertas, en línea y por sucursal: ${offers.length} (${inStock} con stock)`,
    `  Errores: ${errors.length}`,
    ...errors.map((error) => `    ${error}`),
  ].join('\n');
}

// El mismo archivo que leen Docker Compose y los comandos de la base.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

try {
  const { createAdapter, route, limit } = readArguments();
  const http = createHttpPageFetcher({
    clock: systemClock,
    userAgent: process.env.COLLECTOR_USER_AGENT || 'recolector-de-precios/0.1',
  });
  // Un recorrido puede tomar minutos: mostrar cada página que se pide permite ver que avanza.
  const pages: PageFetcher = {
    fetch(url) {
      console.error(url);
      return http.fetch(url);
    },
  };
  const collection = await collectSource(createAdapter(pages), systemClock, { route, limit });
  // Los datos van a la salida estándar y lo demás a la de errores, para poder guardarlos con `>`.
  console.log(JSON.stringify(collection, null, 2));
  console.error(summarize(collection));
  if (collection.status !== 'ok') process.exitCode = 1;
} catch (error) {
  // Los errores previstos son `Error` y basta su mensaje; de los demás se muestra todo el detalle.
  console.error(error instanceof Error && error.constructor === Error ? error.message : error);
  process.exitCode = 1;
}
