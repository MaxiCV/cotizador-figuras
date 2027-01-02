import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PageError, type PageFetcher } from '../src/application/ports.ts';
import type { Listing } from '../src/domain/listing.ts';
import { createHangar019Adapter } from '../src/infrastructure/hangar019/adapter.ts';

const SITE = 'https://www.hangar019.cl';
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
const listingHtml = fixture('hangar019-listing');
const productHtml = fixture('hangar019-product');

/** Adaptador que lee las páginas indicadas en lugar de la red, y anota cuáles pidió. */
function createAdapter(pages: Record<string, string>) {
  const requested: string[] = [];
  const fetcher: PageFetcher = {
    async fetch(url) {
      const path = url.replace(SITE, '');
      requested.push(path);
      if (pages[path] === undefined) throw new Error(`La prueba no esperaba que se pidiera ${url}`);
      return pages[path];
    },
  };
  return { adapter: createHangar019Adapter(fetcher), requested };
}

async function toArray<T>(items: AsyncIterable<T>): Promise<T[]> {
  const all: T[] = [];
  for await (const item of items) all.push(item);
  return all;
}

const scan = (pages: Record<string, string>, path: string) => toArray(createAdapter(pages).adapter.scan(path));
const scanListing = (html: string) => scan({ '/149-real-grade-rg': html }, '/149-real-grade-rg');

describe('Listado', () => {
  it('lee cada publicación con los datos que trae la página', async () => {
    expect(await scanListing(listingHtml)).toEqual([
      {
        publicationId: '642',
        title: "Z'Gok Char Ver RG Bandai",
        price: 38990,
        url: `${SITE}/0079/642-char-s-z-gok-rg-bandai-4573102616012.html`,
        ean: '4573102616012',
        reference: '2247112',
        soldOut: true,
        description:
          'Maqueta articulada con accesorios, Real Grade marca BandaiRequiere ArmadoPintura y pegamento opcional',
      },
      {
        publicationId: '7814',
        title: 'Zentraedi Recon Battlepod 1/72 Kitzconcept',
        price: 192990,
        url: `${SITE}/robotech/7814-zentraedi-recon-battlepod-172-kitzconcept-842197100497.html`,
        ean: '0842197100497', // La tienda publica un UPC de 12 dígitos.
        reference: null,
        soldOut: false,
        description: null,
      },
      {
        publicationId: '5933',
        title: 'VF-1A Ben Dixon 1/72 Kitzconcept',
        price: 151992, // Está en oferta: el precio anterior era $ 189.990.
        url: `${SITE}/robotech/5933-vf-1a-ben-dixon-172-kitzconcept.html`,
        ean: null,
        reference: null,
        soldOut: false,
        description: 'Figura transformable marca Kitzconcept',
      },
      {
        publicationId: '7265',
        title: 'DEATHSCYTHE HELL Endless Waltz GUNDAM FIX FIGURATION METAL COMPOSITE BANDAI Bandai',
        price: 552990,
        url: `${SITE}/figuras-articuladas/7265-deathscythe-hell-endless-waltz-gundam-fix-figuration-metal-composite-bandai-bandai-4573102649591.html`,
        ean: '4573102649591',
        reference: null,
        soldOut: false,
        description: 'Figura articulada marca Bandai',
      },
    ] satisfies Listing[]);
  });

  it.each([
    ['ausente', '<span class="price product-price"> $ 38.990 </span>', ''],
    ['ilegible', '$ 38.990', 'Consultar'],
  ])('con un precio %s entrega la publicación sin precio', async (_, original, replacement) => {
    const [first, second] = await scanListing(listingHtml.replace(original, replacement));
    expect(first).toMatchObject({ publicationId: '642', price: null });
    expect(second).toMatchObject({ publicationId: '7814', price: 192990 });
  });

  it('si una oferta no muestra su precio vigente, no usa el anterior', async () => {
    const current = '<span class="price product-price"> $ 151.992 </span>';
    const listings = await scanListing(listingHtml.replace(current, ''));
    expect(listings[2]).toMatchObject({ publicationId: '5933', price: null });
  });

  it('descarta un código de barras con el dígito de control equivocado', async () => {
    const [first] = await scanListing(listingHtml.replaceAll('4573102616012', '4573102616013'));
    expect(first).toMatchObject({ publicationId: '642', ean: null });
  });
});

/** Página de un listado con las publicaciones indicadas. */
function listingPage(ids: number[], total: number): string {
  const items = ids.map(
    (id) => `
      <li class="ajax_block_product">
        <a class="product-name" href="${SITE}/rg/${id}-figura.html" title="Figura ${id}"></a>
        <span class="price product-price"> $ 42.990 </span>
      </li>`,
  );
  return `<div class="product-count"> Mostrando ${ids.length} de ${total} items</div><ul class="product_list">${items.join('')}</ul>`;
}

describe('Paginación', () => {
  it('pide las páginas siguientes hasta completar el total que anuncia la tienda', async () => {
    const { adapter, requested } = createAdapter({
      '/146-high-grade-hg': listingPage([1, 2], 5),
      '/146-high-grade-hg?p=2': listingPage([3, 4], 5),
      '/146-high-grade-hg?p=3': listingPage([5], 5),
    });
    const listings = await toArray(adapter.scan('/146-high-grade-hg'));
    expect(listings.map((l) => l.publicationId)).toEqual(['1', '2', '3', '4', '5']);
    expect(requested).toEqual(['/146-high-grade-hg', '/146-high-grade-hg?p=2', '/146-high-grade-hg?p=3']);
  });

  it('se detiene si la tienda repite la misma página, en lugar de pedirla sin fin', async () => {
    const page = listingPage([1, 2], 5);
    const pages = { '/146-high-grade-hg': page, '/146-high-grade-hg?p=2': page };
    await expect(scan(pages, '/146-high-grade-hg')).rejects.toThrow('se leyeron 2 de 5');
  });

  it.each(['/146-high-grade-hg?n=79', '/buscar?search_query=gundam', '//otro-sitio.cl', '146-high-grade-hg'])(
    'no pide «%s», que no es una categoría o usa parámetros que la tienda no permite',
    async (path) => {
      const { adapter, requested } = createAdapter({});
      await expect(toArray(adapter.scan(path))).rejects.toThrow('no es una categoría de la tienda');
      expect(requested).toEqual([]);
    },
  );
});

describe('Ficha', () => {
  const listing: Listing = {
    publicationId: '6292',
    title: 'Gunpla Kun DX Set Bandai',
    price: 13990,
    url: `${SITE}/super-deformed-sd-bb/6292-gunpla-kun-dx-set-bandai-4573102651181.html`,
    ean: '4573102651181',
    reference: '2640762',
    soldOut: false,
    description: null,
  };
  const read = (html: string, changes: Partial<Listing> = {}) =>
    createAdapter({ [listing.url.replace(SITE, '')]: html }).adapter.read({ ...listing, ...changes });

  it('entrega la venta en línea y cada sucursal, todas con el precio de la ficha', async () => {
    const offers = await read(productHtml, { price: 12990 });
    expect(offers.map((offer) => [offer.branchName, offer.availability])).toEqual([
      [null, 'in_stock'],
      ['Sucursal Providencia', 'out_of_stock'],
      ['Sucursal Santiago Centro', 'out_of_stock'],
      ['Sucursal Viña del Mar', 'out_of_stock'],
      ['Sucursal Concepción', 'in_stock'],
    ]);
    expect(offers.every((offer) => offer.price === 13990)).toBe(true);
    expect(offers[0]).toEqual({
      publicationId: '6292',
      branchName: null,
      seller: null,
      title: 'Gunpla Kun DX Set Bandai',
      price: 13990,
      availability: 'in_stock',
      url: listing.url,
      shippingInfo: 'Envío a Domicilio',
    });
    expect(offers[1].shippingInfo).toBeNull();
  });

  it('acepta una publicación que la tienda muestra sin precio', async () => {
    const offers = await read(productHtml.replace('content="13990"', ''), { price: null });
    expect(offers.map((offer) => offer.price)).toEqual([null, null, null, null, null]);
  });

  it.each([
    ['el precio', 'id="our_price_display"', 'no trae el precio'],
    ['el stock', "class='product_stocks_by_shop'", 'no informa el stock en línea'],
    ['la venta en línea', 'Tienda Online:', 'no informa el stock en línea', 'Casa matriz:'],
    ['un estado de stock desconocido', ' Agotado ', '«Sucursal Providencia: Preventa»', ' Preventa '],
    ['otra publicación', 'value="6292"', 'no es la ficha de la publicación 6292', 'value="6293"'],
  ])('falla con un error claro si cambia %s', async (_, original, message, replacement = '') => {
    const result = read(productHtml.replace(original, replacement));
    await expect(result).rejects.toThrow(PageError);
    await expect(result).rejects.toThrow(message);
    await expect(result).rejects.toThrow('cambió de estructura');
  });
});

describe('Listado que cambió de estructura', () => {
  it.each([
    ['la lista', 'class="product_list', 'class="otra', 'no trae publicaciones'],
    ['las publicaciones', 'ajax_block_product', 'otra', 'no trae publicaciones'],
    ['el total', 'product-count', 'otra', 'no indica cuántas publicaciones'],
    ['los precios', 'product-price', 'otra', 'ninguna publicación trae su precio'],
    ['los títulos', ' title=', ' otro=', 'no trae su título o su enlace'],
    ['los enlaces', '.html', '', 'no trae su título o su enlace'],
    ['el sitio de los enlaces', SITE, 'https://otro-sitio.cl', 'no trae su título o su enlace'],
  ])('falla con un error claro si cambian %s', async (_, original, replacement, message) => {
    const result = scanListing(listingHtml.replaceAll(original, replacement));
    await expect(result).rejects.toThrow(PageError);
    await expect(result).rejects.toThrow(message);
    await expect(result).rejects.toThrow(`${SITE}/149-real-grade-rg: la página cambió de estructura`);
  });
});
