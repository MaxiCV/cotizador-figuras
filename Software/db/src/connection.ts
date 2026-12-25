import { Client } from 'pg';

const { DATABASE_URL, DB_PORT = '5433', POSTGRES_PASSWORD = 'cotizador' } = process.env;

/** Sin `DATABASE_URL` se usa la base de desarrollo que inicia `npm run db:up`, con sus mismas variables. */
export const databaseUrl =
  DATABASE_URL ?? `postgres://cotizador:${encodeURIComponent(POSTGRES_PASSWORD)}@127.0.0.1:${DB_PORT}/cotizador`;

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

/** Ejecuta un comando de npm con una conexión y la cierra al terminar. */
export async function runCommand(command: (client: Client) => Promise<unknown>): Promise<void> {
  let client: Client | undefined;
  try {
    client = await connect(databaseUrl);
    await command(client);
  } catch (error) {
    // Los errores previstos son `Error` y basta su mensaje; de los demás se muestra todo el detalle.
    console.error(error instanceof Error && error.constructor === Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await client?.end();
  }
}
