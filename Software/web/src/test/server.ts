import { vi } from 'vitest';
import { exampleAnswer } from '@cotizador/shared/testing';
import type { CatalogData } from '@cotizador/shared/types';

type Answer = (path: string) => Response | Promise<Response>;

/** Pone `answer` en el lugar del servidor. `path` llega sin `/api/v1`. Devuelve el espía, para revisar qué se pidió. */
export function serve(answer: Answer) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => answer(String(input).replace(/^\/api\/v1/, '')));
}

/** Responde como la API, con los datos de ejemplo u otros. Las pruebas de la API comprueban que ella responda lo mismo. */
export function answerWith(data?: CatalogData): Answer {
  return (path) => {
    const { status, body } = exampleAnswer(path, data);
    return Response.json(body, { status });
  };
}

export const serveExample = (data?: CatalogData) => serve(answerWith(data));

/** Lo que contesta Nginx cuando la API no está disponible. */
export const unavailable = () =>
  Response.json(
    { error: { code: 'servicio-no-disponible', message: 'El servicio no está disponible. Intenta de nuevo en unos minutos.' } },
    { status: 503 },
  );
