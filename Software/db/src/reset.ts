import type { ClientBase } from 'pg';
import { migrate } from './migrate.ts';
import { seed } from './seed.ts';

/** Borra la base completa y la vuelve a crear con el ejemplo. */
export async function reset(client: ClientBase, log?: (message: string) => void): Promise<void> {
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate(client, log);
  await seed(client);
}
