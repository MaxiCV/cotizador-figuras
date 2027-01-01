import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppErrorFilter } from './http/app-error.filter.ts';

/** Ajustes que comparten el servidor y las pruebas. */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  app.setGlobalPrefix('api/v1');
  // Nginx escribe la dirección del visitante en X-Forwarded-For. Se confía solo en ese salto.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.useGlobalFilters(new AppErrorFilter());
  app.enableShutdownHooks();
  return app;
}
