import type { Availability } from '@cotizador/shared/types';
import { PageError } from '../../application/ports.ts';
import { toEan13 } from '../../domain/ean.ts';
import type { Listing, SourceOffer } from '../../domain/listing.ts';
import { parsePrice, toPrice } from '../../domain/price.ts';
import { attributeOf, findAll, parseHtml, textOf, type HtmlNode } from '../html.ts';

/*
 * Interpreta las páginas de Hangar 019, una tienda PrestaShop. Si falta algo que siempre está, lanza un error:
 * una lista vacía o un precio ausente se confundirían con productos que la tienda dejó de vender.
 */

const changed = (url: string, detail: string) => new PageError(url, `la página cambió de estructura: ${detail}.`);

/** `/real-grade-rg/7062-shining-gundam-rg-bandai-4573102687050.html`: la publicación y, casi siempre, su EAN. */
const PRODUCT_PATH = /\/(\d+)-[^/]*?(?:-(\d{12,13}))?\.html$/;

/** Publicaciones de una página de un listado, y cuántas tiene el listado completo. */
export function parseListingPage(html: string, url: string): { listings: Listing[]; total: number } {
  const page = parseHtml(html);
  const listings = findAll(page, '.product_list li.ajax_block_product').map((item) => parseListing(item, url));
  if (listings.length === 0) throw changed(url, 'no trae publicaciones');
  // Una publicación puede no tener precio; que no lo tenga ninguna indica que ahora está en otro lugar.
  if (listings.every((listing) => listing.price === null)) throw changed(url, 'ninguna publicación trae su precio');

  // «Mostrando 1 - 24 de 79 items». `#nb_item` solo trae el total si el listado tiene más de una página.
  const total = Number(/ de (\d+)/.exec(textOf(page, '.product-count'))?.[1]);
  if (!total) throw changed(url, 'no indica cuántas publicaciones tiene el listado');
  return { listings, total };
}

function parseListing(item: HtmlNode, pageUrl: string): Listing {
  const link = URL.parse(attributeOf(item, 'a.product-name', 'href'), pageUrl);
  const [, publicationId, barcode] = PRODUCT_PATH.exec(link?.pathname ?? '') ?? [];
  // El texto del enlace viene cortado en los títulos largos; el atributo, completo.
  const title = attributeOf(item, 'a.product-name', 'title');
  if (!link || link.origin !== new URL(pageUrl).origin || !publicationId || !title) {
    throw changed(pageUrl, 'una publicación no trae su título o su enlace');
  }
  return {
    publicationId,
    title,
    // En una oferta hay dos precios: el vigente y el anterior.
    price: parsePrice(textOf(item, '.product-price:not(.old-price)')),
    url: link.href,
    ean: barcode ? toEan13(barcode) : null,
    reference: textOf(item, '.product-reference') || null,
    soldOut: findAll(item, '.out-of-stock').length > 0,
    description: textOf(item, '.product-desc') || null,
  };
}

const AVAILABILITY = new Map<string, Availability>([
  ['Disponible', 'in_stock'],
  ['Agotado', 'out_of_stock'],
]);

/** Ofertas de una ficha: la venta en línea y una por sucursal, todas al mismo precio. */
export function parseProductPage(html: string, listing: Listing): SourceOffer[] {
  const { publicationId, title, url } = listing;
  const page = parseHtml(html);
  if (attributeOf(page, '#product_page_product_id', 'value') !== publicationId) {
    throw changed(url, `no es la ficha de la publicación ${publicationId}`);
  }
  const price = toPrice(Number(attributeOf(page, '#our_price_display', 'content')));
  if (price === null && listing.price !== null) throw changed(url, 'no trae el precio que muestra el listado');

  // La tienda también escribe `quantityAvailable`, pero vale 0 aunque haya stock.
  const offers = findAll(page, '.product_stocks_by_shop .shop_block').map((shop): SourceOffer => {
    const place = textOf(shop, '.product_stocks_by_shop_label').replace(/:$/, '');
    const stock = textOf(shop, '.product_stocks_by_shop_content');
    const availability = AVAILABILITY.get(stock);
    if (!place || !availability) throw changed(url, `no se entiende el stock «${place}: ${stock}»`);
    const online = place === 'Tienda Online';
    return {
      publicationId,
      branchName: online ? null : place,
      seller: null,
      title,
      price,
      availability,
      url,
      shippingInfo: online ? textOf(page, '.box-cart-bottom p:has(.icon-truck)') || null : null,
    };
  });
  if (!offers.some((offer) => offer.branchName === null)) throw changed(url, 'no informa el stock en línea');
  return offers;
}
