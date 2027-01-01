import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

// Compose lee este archivo por su cuenta. Sin cargarlo aquí, `db:up` y los demás comandos usarían bases distintas.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

/**
 * Sin `DATABASE_URL` se usa la base de desarrollo que inicia `npm run db:up`, con sus mismas variables.
 * Una variable vacía cuenta como ausente, igual que en los archivos de Compose.
 */
export function resolveDatabaseUrl(env: NodeJS.ProcessEnv): string {
  const password = encodeURIComponent(env.POSTGRES_PASSWORD || 'cotizador');
  const host = `${env.DB_HOST || '127.0.0.1'}:${env.DB_PORT || '5433'}`;
  return env.DATABASE_URL || `postgres://cotizador:${password}@${host}/cotizador`;
}

export const databaseUrl = resolveDatabaseUrl(process.env);

export async function connect(url: string): Promise<Client> {
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    return client;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ECONNREFUSED') throw error;
    throw new Error(`No hay conexión con PostgreSQL en ${new URL(url).host}. Inicia la base con «npm run db:up».`, {
      cause: error,
    });
  }
}
