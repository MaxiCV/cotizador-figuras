import { describe, expect, it } from 'vitest';
import { resolveDatabaseUrl } from '../src/connection.ts';

describe('Dirección de la base', () => {
  const development = 'postgres://cotizador:cotizador@127.0.0.1:5433/cotizador';

  it('es la de desarrollo si no hay variables, o si están vacías', () => {
    expect(resolveDatabaseUrl({})).toBe(development);
    expect(resolveDatabaseUrl({ DB_PORT: '', POSTGRES_PASSWORD: '', DATABASE_URL: '' })).toBe(development);
  });
  it('usa el mismo puerto y la misma contraseña que Compose', () => {
    const env = { DB_PORT: '5440', POSTGRES_PASSWORD: 'a/b@c' };
    expect(resolveDatabaseUrl(env)).toBe('postgres://cotizador:a%2Fb%40c@127.0.0.1:5440/cotizador');
  });
  it('dentro de Compose apunta al servicio que indica DB_HOST', () => {
    const env = { DB_HOST: 'db', DB_PORT: '5432' };
    expect(resolveDatabaseUrl(env)).toBe('postgres://cotizador:cotizador@db:5432/cotizador');
  });
  it('da prioridad a DATABASE_URL', () => {
    const env = { DB_PORT: '5440', DATABASE_URL: 'postgres://u:c@servidor/otra' };
    expect(resolveDatabaseUrl(env)).toBe(env.DATABASE_URL);
  });
});
