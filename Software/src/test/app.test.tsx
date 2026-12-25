import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { createSeedData } from '../data/seed';
import { formatShortDate } from '../domain/format';
import { AppProvider } from '../state/AppContext';
import { saveSlice, STORAGE_KEYS, type Slice } from '../state/storage';

function mount(path = '/') {
  return render(<MemoryRouter initialEntries={[path]}><AppProvider><App /></AppProvider></MemoryRouter>);
}

describe('Recorridos del prototipo', () => {
  it.each(['/', '/tiendas', '/cotizacion', '/admin', '/producto/lego-halcon-milenario-75257', '/no-existe'])('mantiene el aviso de datos ficticios en %s', (path) => {
    mount(path);
    expect(screen.getByRole('note')).toHaveTextContent('Prototipo con datos ficticios');
  });
  it('busca, compara, cotiza con cantidad y conserva la lista al recargar', async () => {
    const user = userEvent.setup();
    const view = mount();
    await user.type(screen.getByRole('searchbox'), 'halcon');
    expect(screen.getByRole('heading', { name: '1 producto' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'LEGO Star Wars Halcón Milenario 75257' }));
    const table = screen.getByRole('table', { name: 'Ofertas comparables' });
    expect(within(table).queryByRole('link', { name: /WePlay/ })).not.toBeInTheDocument();
    const paris = within(table).getAllByRole('row').find((row) => row.textContent?.includes('Paris'))!;
    expect(within(paris).queryByText('Disponible')).not.toBeInTheDocument();
    await user.click(within(paris).getByRole('button', { name: /Agregar oferta/ }));
    await user.click(screen.getByRole('link', { name: 'Ver cotización' }));
    expect(screen.getByTestId('quote-total')).toHaveTextContent('$154.990');
    await user.click(screen.getByRole('button', { name: /Aumentar cantidad/ }));
    expect(screen.getByTestId('quote-total')).toHaveTextContent('$309.980');
    view.unmount();
    mount('/cotizacion');
    expect(screen.getByTestId('quote-total')).toHaveTextContent('$309.980');
    expect(screen.getByRole('spinbutton')).toHaveValue(2);
  });
  it('gestiona una tienda, persiste la edición y permite restablecer el ejemplo', async () => {
    const user = userEvent.setup();
    const view = mount('/admin');
    await user.click(screen.getByRole('button', { name: 'Entrar a la demostración' }));
    await user.click(screen.getByRole('button', { name: 'Editar tienda Mirax' }));
    const field = screen.getByRole('textbox', { name: 'Nombre de la tienda' });
    await user.clear(field);
    await user.type(field, 'Mirax editada');
    await user.click(screen.getByRole('button', { name: 'Guardar tienda' }));
    expect(screen.getByRole('status')).toHaveTextContent('Mirax editada guardada');
    view.unmount();
    mount('/tiendas');
    expect(screen.getByRole('heading', { name: 'Mirax editada' })).toBeInTheDocument();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Restablecer datos de ejemplo' }));
    expect(screen.getByRole('heading', { name: 'Mirax' })).toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
  });
  it('crea, edita y elimina una sucursal ilustrativa', async () => {
    const user = userEvent.setup();
    saveSlice('operator', true);
    mount('/admin');
    await user.click(screen.getByRole('button', { name: 'Sucursales' }));
    await user.click(screen.getByRole('button', { name: 'Nueva sucursal' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tienda de la sucursal' }), 'mirax');
    for (const [name, text] of [['Nombre de la sucursal', 'Sucursal de prueba'], ['Dirección ilustrativa', 'Calle ficticia 1'], ['Comuna', 'Santiago'], ['Región', 'Metropolitana'], ['Horario ilustrativo', '10:00 a 18:00']]) await user.type(screen.getByRole('textbox', { name }), text);
    await user.click(screen.getByRole('button', { name: 'Guardar sucursal' }));
    await user.click(screen.getByRole('button', { name: 'Editar Sucursal de prueba de Mirax' }));
    const address = screen.getByRole('textbox', { name: 'Dirección ilustrativa' });
    await user.clear(address);
    await user.type(address, 'Calle ficticia 2');
    await user.click(screen.getByRole('button', { name: 'Guardar sucursal' }));
    expect(screen.getByText(/Calle ficticia 2/)).toBeInTheDocument();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Eliminar Sucursal de prueba de Mirax' }));
    expect(screen.queryByRole('heading', { name: 'Sucursal de prueba' })).not.toBeInTheDocument();
  });
  it('exige revisión explícita de variantes y deja los errores en administración', async () => {
    const user = userEvent.setup();
    mount('/admin');
    await user.click(screen.getByRole('button', { name: 'Entrar a la demostración' }));
    await user.click(screen.getByRole('button', { name: 'Asociaciones' }));
    const confirm = screen.getAllByRole('button', { name: 'Confirmar asociación' })[0];
    expect(confirm).toBeDisabled();
    await user.click(screen.getAllByRole('checkbox')[0]);
    await user.click(confirm);
    expect(screen.getByRole('status')).toHaveTextContent('Asociación confirmada');
    await user.click(screen.getByRole('button', { name: 'Recolecciones' }));
    expect(screen.getByText(/Tiempo de espera agotado/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Catálogo' }));
    expect(screen.queryByText(/Tiempo de espera agotado/)).not.toBeInTheDocument();
  });
});

const HALCON = '/producto/lego-halcon-milenario-75257';
const saved = (slice: Slice) => JSON.parse(localStorage.getItem(STORAGE_KEYS[slice]) ?? 'null');
const addFromMirax = () => screen.getByRole('button', { name: /Agregar oferta de Mirax, Online/ });
const quoteLink = () => within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('link', { name: /Mi cotización/ });

/** Otra pestaña guardó o borró una parte: el navegador se lo avisa a esta con un evento `storage`. */
function fromAnotherTab(slice: Slice, value: unknown) {
  saveSlice(slice, value);
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS[slice], newValue: localStorage.getItem(STORAGE_KEYS[slice]) }));
  });
}

describe('Guardado en el navegador', () => {
  it('guarda el catálogo solo si el operador lo modifica y no deja nada al restablecer', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mount(HALCON);
    expect(localStorage).toHaveLength(0);
    await user.click(addFromMirax());
    expect(saved('quote')).toEqual([{ offerId: 'o01', quantity: 1 }]);
    await user.click(screen.getByRole('link', { name: 'Administración' }));
    await user.click(screen.getByRole('button', { name: 'Entrar a la demostración' }));
    expect(saved('catalog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Eliminar tienda WePlay' }));
    expect(saved('catalog').stores).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Restablecer datos de ejemplo' }));
    expect(localStorage).toHaveLength(0);
  });
  it('conserva lo que se agrega en dos pestañas sin que se respondan entre sí', async () => {
    const user = userEvent.setup();
    mount(HALCON);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    fromAnotherTab('quote', [{ offerId: 'o29', quantity: 2 }]);
    expect(quoteLink()).toHaveAccessibleName(/2 unidades/);
    expect(write).toHaveBeenCalledTimes(1); // Solo la escritura de la otra pestaña.
    await user.click(addFromMirax());
    expect(saved('quote')).toEqual([{ offerId: 'o29', quantity: 2 }, { offerId: 'o01', quantity: 1 }]);
  });
  it('adopta los cambios de administración de otra pestaña y su restablecimiento', () => {
    mount('/tiendas');
    const data = createSeedData();
    data.stores[0].name = 'Mirax renombrada';
    fromAnotherTab('catalog', data);
    expect(screen.getByRole('heading', { name: 'Mirax renombrada' })).toBeInTheDocument();
    fromAnotherTab('catalog', null);
    expect(screen.getByRole('heading', { name: 'Mirax' })).toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
  });
  it('se vacía cuando otra pestaña borra todo el almacenamiento', () => {
    saveSlice('quote', [{ offerId: 'o01', quantity: 3 }]);
    mount('/cotizacion');
    localStorage.clear();
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: null })); });
    expect(screen.getByText('Tu lista de cotización está vacía')).toBeInTheDocument();
  });
  it('avisa si no se puede guardar la lista y deja de avisar cuando vuelve a guardarse', async () => {
    const user = userEvent.setup();
    mount(HALCON);
    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent('hora de Chile continental. Tu lista se guarda en este navegador.');
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Lleno', 'QuotaExceededError'); });
    await user.click(addFromMirax());
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron guardar los últimos cambios');
    expect(footer).toHaveTextContent('Tu lista no se está guardando en este navegador.');
    write.mockRestore();
    await user.click(addFromMirax());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(footer).toHaveTextContent('Tu lista se guarda en este navegador.');
    expect(saved('quote')).toEqual([{ offerId: 'o01', quantity: 2 }]);
  });
  it('si solo falla el catálogo, avisa sin negar que la lista se guarda', async () => {
    const user = userEvent.setup();
    saveSlice('operator', true);
    mount('/admin');
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, text) {
      if (key === STORAGE_KEYS.catalog) throw new DOMException('Lleno', 'QuotaExceededError');
      setItem.call(this, key, text);
    });
    await user.click(screen.getByRole('button', { name: 'Editar tienda Mirax' }));
    await user.click(screen.getByRole('button', { name: 'Guardar tienda' }));
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron guardar los últimos cambios');
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Tu lista se guarda en este navegador.');
  });
});

describe('Historial de precios', () => {
  it('agrupa la tabla por día y deja a cada tienda en el día en que se observó', () => {
    mount(HALCON);
    const table = screen.getByRole('table', { name: 'Historial de precios por día' });
    const rows = within(table).getAllByRole('row').map((row) => [...row.children].map((cell) => cell.textContent));
    expect(rows[0]).toEqual(['Fecha', 'Mirax · Online', 'Paris · Online', 'Falabella · Online']);
    expect(rows.slice(-2)).toEqual([
      [formatShortDate('2026-11-02T09:55:00-03:00'), '—', '$154.990', '—'],
      [formatShortDate('2026-11-03T09:12:00-03:00'), '$149.990', '—', '$159.990'],
    ]);
    expect(rows).toHaveLength(1 + 9 * 2);
  });
  it('muestra al operador la última observación real de una oferta sin precio actual', async () => {
    const user = userEvent.setup();
    saveSlice('operator', true);
    mount('/admin');
    await user.click(screen.getByRole('button', { name: 'Ofertas e historial' }));
    const hidden = screen.getAllByText('La fuente no entregó datos del producto').map((tag) => tag.closest('details')!);
    expect(hidden).toHaveLength(3);
    for (const offer of hidden) expect(offer).toHaveTextContent('Última observación: 20-10-2026, 09:25. 7 observaciones conservadas.');
  });
});

describe('Formularios de administración', () => {
  /** Abre administración con la edición de Mirax desplegada. */
  async function editMirax() {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    saveSlice('operator', true);
    mount('/admin');
    await user.click(screen.getByRole('button', { name: 'Editar tienda Mirax' }));
    return user;
  }

  it.each(['Salir de la demostración', 'Restablecer datos de ejemplo'])('descarta el formulario abierto con «%s»', async (leave) => {
    const user = await editMirax();
    await user.click(screen.getByRole('button', { name: leave }));
    await user.click(screen.getByRole('button', { name: 'Entrar a la demostración' }));
    expect(screen.getByRole('heading', { name: 'Tiendas registradas' })).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });
  it('cierra el formulario de una tienda que se eliminó en otra pestaña', async () => {
    await editMirax();
    const data = createSeedData();
    data.stores = data.stores.filter((s) => s.id !== 'mirax');
    fromAnotherTab('catalog', data);
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });
  it('si no se puede guardar explica por qué, conserva lo escrito y no anuncia que guardó', async () => {
    const user = await editMirax();
    const website = screen.getByRole('textbox', { name: 'Sitio web' });
    await user.clear(website);
    await user.type(website, 'ftp://mirax.cl');
    await user.click(screen.getByRole('button', { name: 'Guardar tienda' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe una dirección web completa');
    expect(website).toHaveValue('ftp://mirax.cl');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await user.clear(website);
    await user.type(website, 'https://mirax.cl');
    await user.click(screen.getByRole('button', { name: 'Guardar tienda' }));
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Tienda Mirax guardada.');
  });
  it('al desmarcar «Vende online» oculta las ofertas online y mantiene las de sucursales', async () => {
    const user = await editMirax();
    const online = screen.getByRole('checkbox', { name: 'Vende online' });
    expect(online).toHaveAccessibleDescription(/sus ofertas online se ocultan y su historial se conserva/);
    await user.click(online);
    await user.click(screen.getByRole('button', { name: 'Guardar tienda' }));
    await user.click(screen.getByRole('button', { name: 'Ofertas e historial' }));
    const statusOf = (scope: RegExp) => screen.getAllByText(scope).map((el) => el.closest('summary')!.querySelector('.tag')!.textContent);
    expect(new Set(statusOf(/^Mirax · Online/))).toEqual(new Set(['La tienda no vende online']));
    expect(statusOf(/^Mirax · Sucursal/)).toEqual(['Publicada', 'Publicada']);
  });
});

describe('Límites y ofertas retiradas de la cotización', () => {
  it('identifica ámbito, vendedor y fecha del precio de cada oferta cotizada', () => {
    saveSlice('quote', [{ offerId: 'o06', quantity: 1 }, { offerId: 'o13', quantity: 1 }]);
    mount('/cotizacion');
    const marketplace = screen.getByRole('row', { name: /Hulkbuster/ });
    expect(marketplace).toHaveTextContent('Online · Vende: Juguetería Andes SpA (vendedor ficticio)');
    expect(within(marketplace).getByText('03-11-2026, 09:40')).toHaveAttribute('datetime', '2026-11-03T09:40:00-03:00');
    const branch = screen.getByRole('row', { name: /RX-78-2/ });
    expect(branch).toHaveTextContent(/Sucursal Santiago Centro \(Santiago\)Precio actualizado: 03-11-2026, 09:12/);
    expect(branch).not.toHaveTextContent('Vende:');
  });
  it('no anuncia que agregó cuando la oferta ya está en el máximo', async () => {
    const user = userEvent.setup();
    saveSlice('quote', [{ offerId: 'o01', quantity: 98 }]);
    mount(HALCON);
    await user.click(addFromMirax());
    expect(screen.getByRole('status')).toHaveTextContent(/^Se agregó .*Mirax/);
    expect(screen.getByText('En tu lista: 99 (máximo)')).toBeInTheDocument();
    await user.click(addFromMirax());
    expect(screen.getByRole('status')).toHaveTextContent('No se agregó: ya tienes 99 unidades');
    expect(quoteLink()).toHaveAccessibleName(/99 unidades/);
  });
  it('cuenta en el encabezado lo mismo que el resumen y señala las ofertas retiradas', async () => {
    const user = userEvent.setup();
    const data = createSeedData();
    data.stores = data.stores.filter((s) => s.id !== 'mirax');
    saveSlice('catalog', data);
    saveSlice('quote', [{ offerId: 'o01', quantity: 3 }]);
    mount('/cotizacion');
    expect(quoteLink()).toHaveAccessibleName(/0 unidades.*1 oferta ya no disponible/);
    expect(screen.getByText(/0 unidades en 0 tiendas/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Quitar LEGO Star Wars Halcón Milenario/ }));
    expect(quoteLink()).not.toHaveAccessibleName(/no disponible/);
    expect(screen.getByText('Tu lista de cotización está vacía')).toBeInTheDocument();
  });
  it('muestra y permite quitar una oferta que el catálogo ya no conoce', async () => {
    const user = userEvent.setup();
    saveSlice('quote', [{ offerId: 'ya-no-existe', quantity: 1 }]);
    mount('/cotizacion');
    expect(screen.getByRole('heading', { name: 'Ofertas que ya no están disponibles' })).toBeInTheDocument();
    expect(screen.getByText(/Una oferta que ya no existe en el catálogo/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar una oferta que ya no existe de la cotización' }));
    expect(screen.getByText('Tu lista de cotización está vacía')).toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
  });
});
