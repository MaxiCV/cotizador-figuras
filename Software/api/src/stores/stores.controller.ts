import { Controller, Get, Param } from '@nestjs/common';
import { StoresService } from './stores.service.ts';

@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  async list() {
    return { stores: await this.stores.list() };
  }

  @Get(':id/branches')
  async branches(@Param('id') id: string) {
    return { branches: await this.stores.branchesOf(id) };
  }
}
