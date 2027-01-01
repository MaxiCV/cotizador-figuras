import { Injectable } from '@nestjs/common';
import type { CatalogPage, ProductDetail } from '@cotizador/shared/api';
import { dropUnknownFilters } from '@cotizador/shared/domain/filters';
import { AppError } from '../http/app-error.ts';
import { ProductRepository, type CatalogSearch } from './product.repository.ts';

/** Casos de uso del catálogo. Los demás módulos lo consultan solo a través de esta clase. */
@Injectable()
export class CatalogService {
  constructor(private readonly products: ProductRepository) {}

  async search(search: CatalogSearch): Promise<CatalogPage> {
    const filters = await this.products.findOptions();
    const facets = { ...filters, types: filters.types.map((type) => type.id) };
    const { products, total } = await this.products.search(dropUnknownFilters(search, facets, filters.stores));
    return { products, page: search.page, pageSize: search.pageSize, total, filters };
  }

  async find(productId: string): Promise<ProductDetail> {
    const product = await this.products.find(productId);
    if (!product) throw new AppError('no-encontrado', 'Ese producto ya no está en el catálogo.');
    return product;
  }
}
