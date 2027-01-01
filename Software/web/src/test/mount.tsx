import { render } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router';
import { App } from '../App';
import { AppProvider } from '../state/AppContext';

/** Botón «Atrás» del navegador. */
function Back() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>Atrás</button>;
}

/** Abre el sitio en una dirección, como al recargar: sin nada en memoria. */
export function mount(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Back />
      <AppProvider>
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
}
