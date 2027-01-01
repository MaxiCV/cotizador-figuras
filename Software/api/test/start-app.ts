import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.ts';
import { configureApp } from '../src/configure-app.ts';
import { DATABASE_URL } from '../src/database/database.ts';

/** Inicia la API completa en un puerto libre, con la base indicada y, si hace falta, controladores de prueba. */
export async function startApp(databaseUrl: string, controllers: Type[] = []) {
  const module = await Test.createTestingModule({ imports: [AppModule], controllers })
    .overrideProvider(DATABASE_URL)
    .useValue(databaseUrl)
    .compile();
  const app = configureApp(module.createNestApplication<NestExpressApplication>({ logger: false }));
  await app.listen(0, '127.0.0.1');
  const base = `${await app.getUrl()}/api/v1`;
  return {
    app,
    async request<Body = unknown>(path: string, init?: RequestInit) {
      const response = await fetch(base + path, init);
      return { status: response.status, body: (await response.json()) as Body };
    },
  };
}

export type RunningApp = Awaited<ReturnType<typeof startApp>>;
