import { Module } from '@nestjs/common';
import { PostgresStoreRepository } from './postgres-store.repository.ts';
import { StoreRepository } from './store.repository.ts';
import { StoresController } from './stores.controller.ts';
import { StoresService } from './stores.service.ts';

@Module({
  controllers: [StoresController],
  providers: [StoresService, { provide: StoreRepository, useClass: PostgresStoreRepository }],
})
export class StoresModule {}
