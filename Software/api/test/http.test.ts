import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSeededDatabase, type TestDatabase } from '@cotizador/db/testing';
import { startApp, type RunningApp } from './start-app.ts';

@Controller('prueba')
class ProbeController {
  @Get('falla')
  fail() {
    throw new Error('clave secreta en /etc/passwd');
  }

  @Get('direccion')
  address(@Req() request: Request) {
    return { ip: request.ip };
  }
}

const failure = (status: number, code: string) => ({
  status,
  body: { error: { code, message: expect.any(String) } },
});

describe('API con la base disponible', () => {
  let db: TestDatabase;
  let api: RunningApp;
  beforeAll(async () => {
    db = await createSeededDatabase();
    api = await startApp(db.url, [ProbeController]);
  });
  afterAll(async () => {
    await api?.app.close();
    await db?.drop();
  });

  it('informa que puede atender', async () => {
    expect(await api.request('/health')).toEqual({ status: 200, body: { status: 'ok' } });
  });

  const json = { 'content-type': 'application/json' };
  it.each<[string, string, RequestInit, number, string]>([
    ['una dirección desconocida', '/no-existe', {}, 404, 'no-encontrado'],
    ['un método que la ruta no admite', '/stores', { method: 'DELETE' }, 404, 'no-encontrado'],
    ['una dirección mal codificada', '/stores/%E0%A4%A/branches', {}, 400, 'solicitud-invalida'],
    ['un carácter nulo', '/stores/%00/branches', {}, 400, 'solicitud-invalida'],
    ['un JSON mal formado', '/stores', { method: 'POST', headers: json, body: '{' }, 400, 'solicitud-invalida'],
    [
      'un cuerpo demasiado grande',
      '/stores',
      { method: 'POST', headers: json, body: JSON.stringify('a'.repeat(200_000)) },
      413,
      'cuerpo-demasiado-grande',
    ],
  ])('responde con el formato del contrato ante %s', async (_, path, init, status, code) => {
    expect(await api.request(path, init)).toEqual(failure(status, code));
  });

  it('no revela el detalle de una falla interna', async () => {
    const response = await api.request('/prueba/falla');
    expect(response).toEqual(failure(500, 'error-interno'));
    expect(JSON.stringify(response.body)).not.toContain('secreta');
  });

  it('toma la dirección del visitante que escribe Nginx, no la que invente la petición', async () => {
    const seen = async (header: string) => {
      const init = { headers: { 'x-forwarded-for': header } };
      return (await api.request<{ ip: string }>('/prueba/direccion', init)).body.ip;
    };
    expect(await seen('203.0.113.7')).toBe('203.0.113.7');
    expect(await seen('198.51.100.1, 203.0.113.7')).toBe('203.0.113.7');
  });
});

describe('API sin base de datos', () => {
  let api: RunningApp;
  // En el puerto 1 no atiende nadie.
  beforeAll(async () => {
    api = await startApp('postgres://cotizador:cotizador@127.0.0.1:1/cotizador');
  });
  afterAll(() => api?.app.close());

  it.each(['/health', '/stores', '/stores/mirax/branches'])('arranca igual y avisa en %s', async (path) => {
    expect(await api.request(path)).toEqual(failure(503, 'servicio-no-disponible'));
  });
});
