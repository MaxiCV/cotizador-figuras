import { AccessDeniedError, PageError, type Clock, type PageFetcher } from '../../application/ports.ts';

/** Pausa entre una petición y la siguiente, también si es un reintento. */
const PAUSE_MS = 2_000;
const TIMEOUT_MS = 15_000;
const RETRIES = 2;

export interface HttpOptions {
  clock: Clock;
  /** Nombre con que el recolector se presenta ante la tienda. */
  userAgent: string;
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}

/** Pide páginas de a una, sin cookies y sin hacerse pasar por un navegador. */
export function createHttpPageFetcher(options: HttpOptions): PageFetcher {
  const { clock, userAgent, timeoutMs = TIMEOUT_MS, fetch = globalThis.fetch } = options;
  let nextRequestAt = 0;

  return {
    async fetch(url) {
      let failure = '';
      for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
        const wait = nextRequestAt - clock.now().getTime();
        if (wait > 0) await clock.sleep(wait);
        try {
          const response = await fetch(url, {
            headers: { 'user-agent': userAgent, accept: 'text/html' },
            // Seguir una redirección sería otra petición sin pausa, y quizás hacia otro sitio.
            redirect: 'manual',
            signal: AbortSignal.timeout(timeoutMs),
          });
          const denied = isDenied(response);
          if (response.ok && !denied) return await response.text();

          // La página de un error no se usa. Si no se descarta, la conexión queda abierta hasta agotar la espera.
          response.body?.cancel().catch(() => {});
          if (denied) throw new AccessDeniedError(url, `la tienda rechazó el acceso (${response.status}).`);
          if (response.status < 500) throw new PageError(url, `respondió ${describe(response)}.`);
          failure = `respondió ${response.status}`;
        } catch (error) {
          if (error instanceof PageError) throw error;
          failure = describeFailure(error);
        } finally {
          // Se cuenta desde que termina la petición: a una tienda lenta se le da más tiempo, no menos.
          nextRequestAt = clock.now().getTime() + PAUSE_MS;
        }
      }
      throw new PageError(url, `${failure}, en ${RETRIES + 1} intentos.`);
    },
  };
}

/** Un rechazo, o un desafío de Cloudflare, que puede llegar con cualquier estado. */
function isDenied({ status, headers }: Response): boolean {
  return [401, 403, 429].includes(status) || headers.get('cf-mitigated') === 'challenge';
}

function describe({ status, headers }: Response): string {
  const location = headers.get('location');
  return location ? `${status} hacia ${location}` : String(status);
}

/** `fetch` informa toda falla de red como «fetch failed» y deja el código en `cause`. */
function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) return 'no respondió';
  if (error.name === 'TimeoutError') return 'no respondió a tiempo';
  const code = (error.cause as NodeJS.ErrnoException | undefined)?.code;
  return `falló la conexión (${code ?? error.message})`;
}
