import { Controller, Get, Param } from '@nestjs/common';
import { OffersService } from './offers.service.ts';

@Controller()
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Get('products/:id/offers')
  async ofProduct(@Param('id') id: string) {
    return { offers: await this.offers.ofProduct(id) };
  }

  @Get('offers/:id/history')
  history(@Param('id') id: string) {
    return this.offers.history(id);
  }
}
