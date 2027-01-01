import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { DatabaseError, Pool, type QueryResultRow } from 'pg';
import { AppError } from '../http/app-error.ts';

export const DATABASE_URL = Symbol('DATABASE_URL');

/** Conexiones a PostgreSQL. Los repositorios consultan aquí y reciben los errores ya traducidos. */
@Injectable()
export class Database implements OnApplicationShutdown {
  private readonly logger = new Logger('PostgreSQL');
  private readonly pool: Pool;

  constructor(@Inject(DATABASE_URL) connectionString: string) {
    this.pool = new Pool({ connectionString, connectionTimeoutMillis: 3_000, query_timeout: 10_000 });
    // Sin este aviso, perder una conexión inactiva detendría el proceso. La siguiente consulta abre otra.
    this.pool.on('error', (error) => this.logger.warn(`Se perdió una conexión: ${error.message}`));
  }

  async query<Row extends QueryResultRow>(sql: string, values?: unknown[]): Promise<Row[]> {
    try {
      return (await this.pool.query<Row>(sql, values)).rows;
    } catch (error) {
      throw translate(error);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}

function translate(error: unknown): unknown {
  // Un DatabaseError es una respuesta de PostgreSQL; cualquier otra falla significa que no respondió.
  const sqlState = error instanceof DatabaseError ? (error.code ?? '') : null;
  // Clases 08 (conexión), 53 (sin recursos) y 57P (apagándose o iniciando): tampoco puede atender.
  if (sqlState === null || /^(08|53|57P)/.test(sqlState)) {
    return new AppError('servicio-no-disponible', 'El servicio no está disponible. Intenta de nuevo en unos minutos.', {
      cause: error,
    });
  }
  // Texto que PostgreSQL no puede guardar, como el carácter nulo de `%00` en una dirección.
  if (sqlState === '22021') return new AppError('solicitud-invalida', 'La petición contiene caracteres no válidos.');
  return error;
}
