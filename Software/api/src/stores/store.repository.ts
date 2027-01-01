import type { Branch, Store } from '@cotizador/shared/types';

/**
 * Lo que los casos de uso necesitan del almacenamiento, sin decir cuál es.
 * Trae solo lo vigente, en el orden en que se creó: una tienda o sucursal dada de baja no aparece.
 */
export abstract class StoreRepository {
  abstract findAll(): Promise<Store[]>;
  abstract exists(storeId: string): Promise<boolean>;
  abstract findBranches(storeId: string): Promise<Branch[]>;
}
