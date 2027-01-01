import { Injectable } from '@nestjs/common';
import type { Branch, Store } from '@cotizador/shared/types';
import { AppError } from '../http/app-error.ts';
import { StoreRepository } from './store.repository.ts';

/** Casos de uso del directorio de tiendas. */
@Injectable()
export class StoresService {
  constructor(private readonly stores: StoreRepository) {}

  list(): Promise<Store[]> {
    return this.stores.findAll();
  }

  async branchesOf(storeId: string): Promise<Branch[]> {
    if (!(await this.stores.exists(storeId))) {
      throw new AppError('no-encontrado', 'Esa tienda ya no está registrada.');
    }
    return this.stores.findBranches(storeId);
  }
}
