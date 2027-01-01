import { Controller, Get, Param, Query } from '@nestjs/common';
import { parseCatalogQuery } from './catalog-query.ts';
import { CatalogService } from './catalog.service.ts';

@Controller('products')
export class ProductsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  search(@Query() query: Record<string, unknown>) {
    return this.catalog.search(parseCatalogQuery(query));
  }

  @Get(':id')
  find(@Param('id') id: string) {
    return this.catalog.find(id);
  }
}
