import type { ClientBase } from 'pg';
import { databaseUrl, runCommand } from './connection.ts';
import { migrate } from './migrate.ts';
import { seed } from './seed.ts';

/** Borra la base completa y la vuelve a crear con el ejemplo. */
export async function reset(client: ClientBase, log?: (message: string) => void): Promise<void> {
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate(client, log);
  await seed(client);
}

if (import.meta.main) {
  await runCommand(async (client) => {
    const { hostname } = new URL(databaseUrl);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(hostname)) {
      throw new Error('«db:reset» borra todos los datos, así que solo funciona con una base local.');
    }
    await reset(client);
    console.log('Base recreada con los datos de ejemplo.');
  });
}
