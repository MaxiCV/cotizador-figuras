import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AppProvider, STORAGE_KEY } from '../state/AppContext';
import { createInitialState } from '../state/reducer';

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
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).operator).toBe(false);
  });
  it('crea, edita y elimina una sucursal ilustrativa', async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...createInitialState(), operator: true }));
    mount('/admin');
    await user.click(screen.getByRole('button', { name: 'Sucursales' }));
    await user.click(screen.getByRole('button', { name: 'Nueva sucursal' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tienda de la sucursal' }), 'mirax');
    for (const [name, text] of [['Nombre de la sucursal', 'Sucursal de prueba'], ['Dirección ilustrativa', 'Calle ficticia 1'], ['Comuna', 'Santiago'], ['Región', 'Metropolitana'], ['Horario ilustrativo', '10:00 a 18:00']]) await user.type(screen.getByRole('textbox', { name }), text);
    await user.click(screen.getByRole('button', { name: 'Guardar sucursal' }));
    await user.click(screen.getByRole('button', { name: 'Editar Sucursal de prueba de mirax' }));
    const address = screen.getByRole('textbox', { name: 'Dirección ilustrativa' });
    await user.clear(address);
    await user.type(address, 'Calle ficticia 2');
    await user.click(screen.getByRole('button', { name: 'Guardar sucursal' }));
    expect(screen.getByText(/Calle ficticia 2/)).toBeInTheDocument();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Eliminar Sucursal de prueba de mirax' }));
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
