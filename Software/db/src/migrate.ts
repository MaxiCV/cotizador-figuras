import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import type { ClientBase } from 'pg';
import { runCommand } from './connection.ts';

/** Aplica las migraciones que falten, en orden. Si una falla, no queda aplicada ninguna de ellas. */
export function migrate(client: ClientBase, log: (message: string) => void = console.log) {
  return runner({
    dbClient: client,
    dir: fileURLToPath(new URL('../migrations', import.meta.url)),
    direction: 'up',
    migrationsTable: 'migrations',
    singleTransaction: true,
    log,
  });
}

if (import.meta.main) await runCommand(migrate);
