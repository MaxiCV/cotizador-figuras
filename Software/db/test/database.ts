import { randomUUID } from 'node:crypto';
import { connect, databaseUrl } from '../src/connection.ts';

async function onServer(sql: string): Promise<void> {
  const server = await connect(databaseUrl);
  await server.query(sql).finally(() => server.end());
}

/** Base vacía y desechable: las pruebas usan el servidor de desarrollo sin tocar los datos que tenga. */
export async function createTestDatabase() {
  const name = `prueba_${randomUUID().replaceAll('-', '')}`;
  await onServer(`CREATE DATABASE ${name}`);
  const url = new URL(databaseUrl);
  url.pathname = name;
  const client = await connect(url.href);
  return {
    client,
    async drop() {
      await client.end();
      await onServer(`DROP DATABASE ${name}`);
    },
  };
}

export type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>;
export const silent = () => {};
