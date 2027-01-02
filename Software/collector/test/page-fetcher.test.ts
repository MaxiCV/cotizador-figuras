import { describe, expect, it } from 'vitest';
import { AccessDeniedError, PageError } from '../src/application/ports.ts';
import { createHttpPageFetcher } from '../src/infrastructure/http/page-fetcher.ts';
import { createFakeClock } from './fake-clock.ts';

const URL_A = 'https://tienda.cl/a';
const page = () => new Response('<html>hola</html>');
const failure = (status: number, headers?: Record<string, string>) => new Response('', { status, headers });
const networkFailure = () => new TypeError('fetch failed', { cause: Object.assign(new Error(), { code: 'ECONNRESET' }) });

/** Cliente que recibe estas respuestas, cada una tras un segundo, y anota la hora de cada petición. */
function createFetcher(...answers: (Response | Error)[]) {
  const clock = createFakeClock();
  const start = clock.now().getTime();
  const requests: { second: number; init: RequestInit | undefined }[] = [];
  const pages = createHttpPageFetcher({
    clock,
    userAgent: 'recolector-de-prueba/1.0',
    async fetch(_, init) {
      requests.push({ second: (clock.now().getTime() - start) / 1000, init });
      await clock.sleep(1000);
      const answer = answers.shift();
      if (!answer) throw new Error('La prueba no esperaba otra petición');
      if (answer instanceof Error) throw answer;
      return answer;
    },
  });
  return { pages, clock, requests, seconds: () => requests.map((request) => request.second) };
}

describe('Peticiones a una tienda', () => {
  it('deja 2 segundos entre el fin de una y el inicio de la siguiente, sin esperar de más', async () => {
    const { pages, clock, seconds } = createFetcher(page(), page(), page());
    expect(await pages.fetch(URL_A)).toBe('<html>hola</html>');
    await pages.fetch(URL_A);
    await clock.sleep(5000);
    await pages.fetch(URL_A);
    expect(seconds()).toEqual([0, 3, 9]);
  });

  it('se presenta con el nombre configurado', async () => {
    const { pages, requests } = createFetcher(page());
    await pages.fetch(URL_A);
    expect(requests[0].init?.headers).toMatchObject({ 'user-agent': 'recolector-de-prueba/1.0' });
  });

  it.each([
    ['una falla de red', networkFailure],
    ['un error del servidor', () => failure(503)],
  ])('reintenta ante %s, con la misma pausa', async (_, answer) => {
    const { pages, seconds } = createFetcher(answer(), answer(), page());
    expect(await pages.fetch(URL_A)).toBe('<html>hola</html>');
    expect(seconds()).toEqual([0, 3, 6]);
  });

  it.each([
    ['la red falla', networkFailure, 'falló la conexión (ECONNRESET), en 3 intentos'],
    ['el servidor falla', () => failure(500), 'respondió 500, en 3 intentos'],
  ])('desiste después de dos reintentos si %s', async (_, answer, message) => {
    const { pages, requests } = createFetcher(answer(), answer(), answer(), page());
    await expect(pages.fetch(URL_A)).rejects.toThrow(new PageError(URL_A, `${message}.`));
    expect(requests).toHaveLength(3);
  });

  it('corta una petición que no termina y la cuenta como falla', async () => {
    let attempts = 0;
    const pages = createHttpPageFetcher({
      clock: createFakeClock(),
      userAgent: 'recolector-de-prueba/1.0',
      timeoutMs: 5,
      fetch: (_, init) =>
        new Promise((_resolve, reject) => {
          attempts += 1;
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    });
    await expect(pages.fetch(URL_A)).rejects.toThrow('no respondió a tiempo, en 3 intentos');
    expect(attempts).toBe(3);
  });

  it.each([
    ['una página que no existe', failure(404), 'respondió 404'],
    ['una redirección', failure(301, { location: 'https://tienda.cl/b' }), 'respondió 301 hacia https://tienda.cl/b'],
  ])('no reintenta ante %s', async (_, answer, message) => {
    const { pages, requests } = createFetcher(answer);
    await expect(pages.fetch(URL_A)).rejects.toThrow(message);
    expect(requests).toHaveLength(1);
    expect(requests[0].init?.redirect).toBe('manual');
  });

  it.each([
    ['401', failure(401)],
    ['403', failure(403)],
    ['429', failure(429)],
    ['un desafío de Cloudflare con 503', failure(503, { 'cf-mitigated': 'challenge' })],
    ['un desafío de Cloudflare con 200', failure(200, { 'cf-mitigated': 'challenge' })],
  ])('ante %s informa el rechazo sin insistir', async (_, answer) => {
    const { pages, requests } = createFetcher(answer);
    await expect(pages.fetch(URL_A)).rejects.toThrow(AccessDeniedError);
    expect(requests).toHaveLength(1);
  });
});
