import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { computeQuote } from '@cotizador/shared/domain/quote';
import { useApp } from '../state/AppContext';

export function Layout() {
  const { state, dispatch, unsaved } = useApp();
  const { pathname } = useLocation();
  const { units, unavailable } = computeQuote(state.data, state.quote);
  const unavailableLabel = unavailable.length === 1 ? '1 oferta ya no disponible' : `${unavailable.length} ofertas ya no disponibles`;

  useEffect(() => {
    window.scrollTo?.(0, 0);
    document.getElementById('contenido')?.focus({ preventScroll: true });
  }, [pathname]);

  const handleReset = () => {
    if (window.confirm('¿Restablecer los datos de ejemplo? Se vaciará la lista de cotización y se perderán los cambios de administración.')) {
      dispatch({ type: 'reset' });
    }
  };

  return (
    <div className="app">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <div className="disclaimer" role="note">
        <strong>Prototipo con datos ficticios.</strong> Los nombres de tiendas son reales, pero precios, stock, sucursales y
        vendedores son inventados y no representan ofertas vigentes.
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label="Cotizador de Figuras Chile, ir al catálogo">
            <span className="brand-mark" aria-hidden="true">
              F
            </span>
            <span>
              Cotizador de Figuras <span className="brand-country">Chile</span>
            </span>
          </Link>
          <nav aria-label="Principal">
            <ul className="nav-list">
              <li>
                <NavLink to="/" end>
                  Catálogo
                </NavLink>
              </li>
              <li>
                <NavLink to="/tiendas">Tiendas</NavLink>
              </li>
              <li>
                <NavLink to="/cotizacion">
                  Mi cotización
                  <span className="badge-count" aria-label={`${units} ${units === 1 ? 'unidad' : 'unidades'}`}>
                    {units}
                  </span>
                  {unavailable.length > 0 && (
                    <span className="badge-alert" title={unavailableLabel}>
                      <span aria-hidden="true">!</span>
                      <span className="visually-hidden">{unavailableLabel}</span>
                    </span>
                  )}
                </NavLink>
              </li>
              <li>
                <NavLink to="/admin">Administración</NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="contenido" className="container main" tabIndex={-1}>
        <Outlet />
      </main>
      {Object.values(unsaved).some(Boolean) && (
        <p className="save-alert" role="alert">
          <strong>No se pudieron guardar los últimos cambios en este navegador.</strong> Se perderán si cierras o recargas la
          página.
        </p>
      )}
      <footer className="site-footer">
        <div className="container footer-inner">
          <p>
            Encuentra tu próxima pieza. Precios en pesos chilenos y fechas en hora de Chile continental.{' '}
            {unsaved.quote ? 'Tu lista no se está guardando en este navegador.' : 'Tu lista se guarda en este navegador.'}
          </p>
          <button type="button" className="btn btn-ghost" onClick={handleReset}>
            Restablecer datos de ejemplo
          </button>
        </div>
      </footer>
    </div>
  );
}
