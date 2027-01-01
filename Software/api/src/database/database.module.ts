import { Global, Module } from '@nestjs/common';
import { databaseUrl } from '@cotizador/db/connection';
import { Database, DATABASE_URL } from './database.ts';

@Global()
@Module({
  providers: [{ provide: DATABASE_URL, useValue: databaseUrl }, Database],
  exports: [Database],
})
export class DatabaseModule {}
