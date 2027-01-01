import { randomUUID } from 'node:crypto';
import { connect, databaseUrl } from './connection.ts';
import { migrate } from './migrate.ts';
import { seed } from './seed.ts';

async function onServer(sql: string): Promise<void> {
  const server = await connect(databaseUrl);
  await server.query(sql).finally(() => server.end());
}

/** Base vacía y desechable: las pruebas usan el servidor de desarrollo sin tocar los datos que tenga. */
export async function createTestDatabase() {
  const name = `prueba_${randomUUID().replaceAll('-', '')}`;
  await onServer(`CREATE DATABASE ${name}`);
  const address = new URL(databaseUrl);
  address.pathname = name;
  const url = address.href;
  const client = await connect(url);
  return {
    url,
    client,
    async drop() {
      await client.end();
      await onServer(`DROP DATABASE ${name}`);
    },
  };
}

/** La misma base, ya migrada y con los datos de ejemplo. */
export async function createSeededDatabase(): Promise<TestDatabase> {
  const db = await createTestDatabase();
  await migrate(db.client, silent);
  await seed(db.client);
  return db;
}

export type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>;
export const silent = () => {};
