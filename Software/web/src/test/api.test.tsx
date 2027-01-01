import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished } from 'vitest';
import { createSeedData } from '@cotizador/shared/data/seed';
import type { CatalogData } from '@cotizador/shared/types';
import { ProductThumb } from '../components/ui';
import { mount } from './mount';
import { answerWith, serve, serveExample, unavailable } from './server';

const HALCON = '/producto/lego-halcon-milenario-75257';
const example = answerWith();
const count = (name: string) => screen.findByRole('heading', { name });
const names = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
/** Direcciones pedidas a la API, sin `/api/v1`. */
const requests = (server: ReturnType<typeof serve>) => server.mock.calls.map(([input]) => String(input).replace('/api/v1', ''));

/** Catálogo con `total` productos, todos con una oferta. */
function largeCatalog(total: number): CatalogData {
  const data = createSeedData();
  const [product] = data.products;
  const [offer] = data.offers;
  const copies = Array.from({ length: total }, (_, index) => String(index + 1).padStart(3, '0'));
  data.products = copies.map((n) => ({ ...product, id: `figura-${n}`, name: `Figura ${n}` }));
  data.offers = copies.map((n) => ({ ...offer, id: `oferta-${n}`, productId: `figura-${n}`, price: 100_000 - Number(n) }));
  return data;
}

describe('Consultas del catálogo', () => {
  it('traduce la dirección del sitio a los parámetros de la API', async () => {
    const server = serveExample();
    mount('/?q=gundam&tipo=model-kit&marca=Bandai Spirits&franquicia=Mobile Suit Gundam&tienda=mirax&min=1000&max=50000&orden=precio-asc&pagina=2');
    await count('2 productos');
    const [path, query] = requests(server)[0].split('?');
    expect(path).toBe('/products');
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      q: 'gundam',
      type: 'model-kit',
      brand: 'Bandai Spirits',
      franchise: 'Mobile Suit Gundam',
      store: 'mirax',
      minPrice: '1000',
      maxPrice: '50000',
      sort: 'precio-asc',
      page: '2',
    });
  });

  it('muestra elegidos los filtros del enlace cuando llegan sus opciones', async () => {
    mount('/?tipo=model-kit&marca=Bandai Spirits&tienda=weplay');
    expect(screen.getByLabelText('Tipo de producto')).toBeDisabled();
    await count('3 productos');
    expect(screen.getByLabelText('Tipo de producto')).toHaveDisplayValue('Model kit');
    expect(screen.getByLabelText('Marca')).toHaveDisplayValue('Bandai Spirits');
    expect(screen.getByLabelText('Tienda')).toHaveDisplayValue('WePlay');
  });

  it('al escribir consulta una vez por pausa, no por tecla', async () => {
    const user = userEvent.setup();
    const server = serveExample();
    mount();
    await count('14 productos');
    await user.type(screen.getByRole('searchbox'), 'halcon');
    await count('1 producto');
    expect(requests(server)).toEqual([expect.stringContaining('sort='), expect.stringContaining('q=halcon&')]);
  });

  it('Enter busca sin esperar la pausa', async () => {
    const user = userEvent.setup();
    const server = serveExample();
    mount();
    await count('14 productos');
    await user.type(screen.getByRole('searchbox'), 'halcon{Enter}');
    expect(requests(server).at(-1)).toContain('q=halcon&');
  });

  it('un filtro que se elige mientras se escribe no borra lo escrito, ni al revés', async () => {
    const user = userEvent.setup();
    mount();
    await count('14 productos');
    await user.type(screen.getByRole('searchbox'), 'grogu');
    await user.selectOptions(screen.getByLabelText('Tienda'), 'mirax');
    await count('1 producto');
    expect(screen.getByRole('searchbox')).toHaveValue('grogu');
    expect(screen.getByLabelText('Tienda')).toHaveDisplayValue('Mirax');
  });

  it('deja a la vista los resultados anteriores hasta que llegan los nuevos', async () => {
    const user = userEvent.setup();
    let respond = () => {};
    serve((path) => {
      if (!path.includes('brand=')) return example(path);
      return new Promise((resolve) => { respond = () => resolve(example(path)); });
    });
    mount();
    await count('14 productos');
    const results = screen.getByRole('region', { name: '14 productos' });
    await user.selectOptions(screen.getByLabelText('Marca'), 'LEGO');
    expect(results).toHaveAttribute('aria-busy', 'true');
    expect(names()).toHaveLength(14);
    await act(async () => respond());
    await count('3 productos');
    expect(results).toHaveAttribute('aria-busy', 'false');
  });

  it('si una búsqueda anterior responde después, no reemplaza a la actual', async () => {
    const user = userEvent.setup();
    let respond = () => {};
    serve((path) => {
      if (!path.includes('q=lego&')) return example(path);
      return new Promise((resolve) => { respond = () => resolve(example(path)); });
    });
    mount();
    await count('14 productos');
    await user.type(screen.getByRole('searchbox'), 'lego{Enter}');
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'halcon{Enter}');
    await count('1 producto');
    await act(async () => respond());
    expect(names()).toEqual(['LEGO Star Wars Halcón Milenario 75257']);
  });

  it('al volver muestra de inmediato lo que ya se había pedido', async () => {
    const user = userEvent.setup();
    const server = serveExample();
    mount();
    await count('14 productos');
    await user.click(screen.getByRole('link', { name: 'LEGO Star Wars Halcón Milenario 75257' }));
    await screen.findByRole('table', { name: 'Historial de precios por día' });
    const before = server.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByRole('heading', { name: '14 productos' })).toBeInTheDocument();
    expect(server).toHaveBeenCalledTimes(before);
  });

  it('distingue un catálogo vacío de una búsqueda sin resultados', async () => {
    const user = userEvent.setup();
    serveExample({ ...createSeedData(), stores: [], branches: [], offers: [] });
    const view = mount();
    expect(await screen.findByRole('heading', { name: 'Todavía no hay productos publicados' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Tiendas' }));
    expect(await screen.findByRole('heading', { name: 'No hay tiendas para mostrar' })).toBeInTheDocument();
    view.unmount();

    serveExample();
    mount('/?q=nada-se-llama-asi');
    await user.click(await screen.findByRole('button', { name: 'Limpiar búsqueda y filtros' }));
    await count('14 productos');
  });
});

describe('Páginas del catálogo', () => {
  const pages = () => screen.getByRole('navigation', { name: 'Páginas del catálogo' });

  it('no aparecen si todo cabe en una', async () => {
    mount();
    await count('14 productos');
    expect(screen.queryByRole('navigation', { name: 'Páginas del catálogo' })).not.toBeInTheDocument();
  });

  it('recorre los resultados, vuelve al inicio de la lista y respeta «Atrás»', async () => {
    const user = userEvent.setup();
    serveExample(largeCatalog(50));
    mount('/?marca=LEGO');
    await count('50 productos');
    expect(names()).toHaveLength(24);
    expect(pages()).toHaveTextContent(/^Página 1 de 3Siguiente$/);

    await user.click(within(pages()).getByRole('link', { name: 'Siguiente' }));
    expect(await screen.findByRole('link', { name: 'Figura 025' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '50 productos' })).toHaveFocus();
    expect(screen.getByLabelText('Marca')).toHaveDisplayValue('LEGO');
    await user.click(within(pages()).getByRole('link', { name: 'Siguiente' }));
    expect(await screen.findByRole('link', { name: 'Figura 050' })).toBeInTheDocument();
    expect(pages()).toHaveTextContent(/^AnteriorPágina 3 de 3$/);
    expect(names()).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByRole('link', { name: 'Figura 025' })).toBeInTheDocument();
  });

  it('cambiar el orden o un filtro vuelve a la primera', async () => {
    const user = userEvent.setup();
    serveExample(largeCatalog(50));
    mount('/?pagina=3');
    expect(await screen.findByRole('link', { name: 'Figura 050' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'precio-asc');
    expect(await screen.findByRole('link', { name: 'Figura 049' })).toBeInTheDocument();
    expect(pages()).toHaveTextContent('Página 1 de 3');
  });

  it('una página que ya no existe lleva a la primera', async () => {
    const user = userEvent.setup();
    mount('/?pagina=9');
    expect(await screen.findByRole('heading', { name: 'Esta página no tiene productos' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Ir a la primera página' }));
    await count('14 productos');
    expect(names()).toHaveLength(14);
  });
});

describe('Ficha y tiendas', () => {
  it('avisa que un producto no existe, sin insistir', async () => {
    const server = serveExample();
    mount('/producto/no-existe');
    expect(await screen.findByRole('heading', { name: 'Producto no encontrado' })).toBeInTheDocument();
    expect(requests(server)).toEqual(['/products/no-existe', '/products/no-existe/offers']);
  });

  it('muestra un producto sin ofertas publicadas y no pide su historial', async () => {
    const server = serveExample();
    mount('/producto/tf-mp-megatron');
    expect(await screen.findByRole('heading', { name: 'Transformers Masterpiece Megatron' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sin ofertas disponibles por ahora' })).toBeInTheDocument();
    expect(requests(server).filter((path) => path.startsWith('/offers'))).toEqual([]);
  });

  it('identifica la variante y separa la oferta de sucursal de la online', async () => {
    mount('/producto/gundam-rg-rx-78-2-v2');
    const table = await screen.findByRole('table', { name: 'Ofertas comparables' });
    expect(screen.getByText('Model kit')).toBeInTheDocument();
    expect(screen.getByText('Real Grade (RG) Ver. 2.0')).toBeInTheDocument();
    const scopes = within(table).getAllByRole('row').slice(1).map((row) => row.querySelector('[data-label="Ámbito"]')!.textContent);
    expect(scopes).toEqual(['Sucursal Santiago Centro (Santiago)', 'Online', 'Online']);
  });

  it('si solo falla el historial, las ofertas siguen a la vista', async () => {
    const user = userEvent.setup();
    serve((path) => (path.endsWith('/history') ? unavailable() : example(path)));
    mount(HALCON);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el historial');
    expect(screen.getByRole('table', { name: 'Ofertas comparables' })).toBeInTheDocument();
    serveExample();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table', { name: 'Historial de precios por día' })).toBeInTheDocument();
  });

  it('muestra cada tienda con sus sucursales y las filtra por tipo', async () => {
    const user = userEvent.setup();
    mount('/tiendas');
    const mirax = await screen.findByRole('region', { name: 'Sucursales de Mirax' });
    expect(within(mirax).getAllByRole('listitem').map((item) => item.querySelector('strong')!.textContent)).toEqual([
      'Sucursal Providencia',
      'Sucursal Santiago Centro',
    ]);
    await user.selectOptions(screen.getByLabelText('Tipo de tienda'), 'multitienda');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Falabella', 'Paris']);
  });

  it('dibuja con un color neutro una línea que no conoce', () => {
    const { container } = render(<ProductThumb line={{ id: 'linea-1', name: 'Hot Wheels' }} label="Camión" />);
    expect(container).toHaveTextContent('Hot Wheels');
    expect(screen.getByRole('img')).toHaveStyle({ '--line-color': 'var(--line-other)' });
  });
});

describe('Cuando la API falla', () => {
  it.each([
    ['/', 'No se pudo cargar el catálogo', '14 productos'],
    ['/tiendas', 'No se pudieron cargar las tiendas', 'Mirax'],
    [HALCON, 'No se pudo cargar el producto', 'Ofertas comparables'],
  ])('en %s explica el motivo y permite reintentar', async (path, title, recovered) => {
    const user = userEvent.setup();
    serve(unavailable);
    mount(path);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(title);
    expect(alert).toHaveTextContent('El servicio no está disponible. Intenta de nuevo en unos minutos.');
    serveExample();
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: recovered })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un corte breve se resuelve solo', async () => {
    let first = true;
    serve((path) => {
      if (!first) return example(path);
      first = false;
      return unavailable();
    });
    mount();
    await count('14 productos');
  });

  it.each<[string, () => Response, string]>([
    ['el servidor contesta otra cosa', () => new Response('<!doctype html>', { status: 200 }), 'El servicio no está disponible.'],
    ['no hay red', () => { throw new TypeError('Failed to fetch'); }, 'No hay conexión con el servidor.'],
  ])('avisa con un mensaje comprensible si %s', async (_, answer, message) => {
    serve(answer);
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('deja corregir una búsqueda que falló', async () => {
    const user = userEvent.setup();
    serve((path) => (path.includes('brand=Funko') ? unavailable() : example(path)));
    mount();
    await count('14 productos');
    await user.selectOptions(screen.getByLabelText('Marca'), 'Funko');
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Marca')).toHaveDisplayValue('Funko');
    await user.selectOptions(screen.getByLabelText('Marca'), 'LEGO');
    await count('3 productos');
  });

  it('sin Internet sigue consultando, porque la API puede estar en el mismo equipo', async () => {
    const user = userEvent.setup();
    mount();
    await count('14 productos');
    onTestFinished(() => { window.dispatchEvent(new Event('online')); });
    act(() => { window.dispatchEvent(new Event('offline')); });
    await user.click(screen.getByRole('link', { name: 'Tiendas' }));
    expect(await screen.findByRole('heading', { name: 'Mirax' })).toBeInTheDocument();
  });
});
