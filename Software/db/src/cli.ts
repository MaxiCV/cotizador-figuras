import type { Client } from 'pg';
import { connect, databaseUrl } from './connection.ts';
import { migrate } from './migrate.ts';
import { reset } from './reset.ts';
import { seed } from './seed.ts';

/*
 * Entrada de los comandos de npm. Los módulos solo exportan funciones: si cada uno se ejecutara a sí mismo con
 * `import.meta.main`, en Node.js 24.0 y 24.1, que no lo tienen, terminarían sin hacer nada ni avisar.
 */
const commands = new Map<string | undefined, (client: Client) => Promise<unknown>>([
  ['migrate', (client) => migrate(client)],
  [
    'seed',
    async (client) => {
      await seed(client);
      console.log('Datos de ejemplo cargados.');
    },
  ],
  [
    'reset',
    async (client) => {
      if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(databaseUrl).hostname)) {
        throw new Error('«db:reset» borra todos los datos, así que solo funciona con una base local.');
      }
      await reset(client);
      console.log('Base recreada con los datos de ejemplo.');
    },
  ],
]);

let client: Client | undefined;
try {
  const command = commands.get(process.argv[2]);
  if (!command) throw new Error(`Comando desconocido. Usa uno de estos: ${[...commands.keys()].join(', ')}.`);
  client = await connect(databaseUrl);
  await command(client);
} catch (error) {
  // Los errores previstos son `Error` y basta su mensaje; de los demás se muestra todo el detalle.
  console.error(error instanceof Error && error.constructor === Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client?.end();
}
