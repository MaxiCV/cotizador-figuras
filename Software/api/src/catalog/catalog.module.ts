import { Module } from '@nestjs/common';
import { CatalogService } from './catalog.service.ts';
import { PostgresProductRepository } from './postgres-product.repository.ts';
import { ProductRepository } from './product.repository.ts';
import { ProductsController } from './products.controller.ts';

@Module({
  controllers: [ProductsController],
  providers: [CatalogService, { provide: ProductRepository, useClass: PostgresProductRepository }],
  exports: [CatalogService],
})
export class CatalogModule {}
