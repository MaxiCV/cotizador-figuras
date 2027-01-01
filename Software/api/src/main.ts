import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.ts';
import { configureApp } from './configure-app.ts';

const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule));
// En un equipo de desarrollo solo atiende desde ese equipo. La imagen define HOST para que Nginx pueda llegar.
await app.listen(process.env.API_PORT || 3000, process.env.HOST || '127.0.0.1');
