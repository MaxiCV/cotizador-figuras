import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useApp } from '../state/AppContext';

export function Layout() {
  const { state, dispatch } = useApp();
  const { pathname } = useLocation();
  const quoteUnits = state.quote.reduce((sum, item) => sum + item.quantity, 0);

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
                  <span className="badge-count" aria-label={`${quoteUnits} unidades`}>
                    {quoteUnits}
                  </span>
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
      <footer className="site-footer">
        <div className="container footer-inner">
          <p>
            Encuentra tu próxima pieza. Precios en pesos chilenos y fechas en hora de Chile continental.
            Tu lista se guarda en este navegador.
          </p>
          <button type="button" className="btn btn-ghost" onClick={handleReset}>
            Restablecer datos de ejemplo
          </button>
        </div>
      </footer>
    </div>
  );
}
