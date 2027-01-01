import { describe, expect, it } from 'vitest';
import { createSeedData } from '@cotizador/shared/data/seed';
import { StoreRepository } from '../src/stores/store.repository.ts';
import { StoresService } from '../src/stores/stores.service.ts';

/** Reemplaza a PostgreSQL: un caso de uso se prueba sin servidor ni base de datos. */
class MemoryStoreRepository extends StoreRepository {
  private readonly data = createSeedData();

  async findAll() {
    return this.data.stores;
  }
  async exists(storeId: string) {
    return this.data.stores.some((s) => s.id === storeId);
  }
  async findBranches(storeId: string) {
    return this.data.branches.filter((b) => b.storeId === storeId);
  }
}

describe('Casos de uso de tiendas', () => {
  const service = new StoresService(new MemoryStoreRepository());

  it('distingue una tienda sin sucursales de una que no existe', async () => {
    expect(await service.branchesOf('mirax')).toHaveLength(2);
    await expect(service.branchesOf('no-existe')).rejects.toMatchObject({ code: 'no-encontrado' });
  });
});
