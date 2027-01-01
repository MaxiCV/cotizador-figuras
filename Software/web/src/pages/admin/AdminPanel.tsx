import { useState, type ComponentType } from 'react';
import { visibleProducts } from '@cotizador/shared/domain/publication';
import { useApp } from '../../state/AppContext';
import { BranchesSection } from './BranchesSection';
import { MatchesSection } from './MatchesSection';
import { OffersSection } from './OffersSection';
import { RunsSection } from './RunsSection';
import { StoresSection } from './StoresSection';

interface Tab {
  label: string;
  /** Cada sección anuncia lo que ocurrió en el mensaje de estado del panel. */
  Section: ComponentType<{ announce: (message: string) => void }>;
}

const TABS: Tab[] = [
  { label: 'Tiendas', Section: StoresSection },
  { label: 'Sucursales', Section: BranchesSection },
  { label: 'Asociaciones', Section: MatchesSection },
  { label: 'Recolecciones', Section: RunsSection },
  { label: 'Ofertas e historial', Section: OffersSection },
];

export function AdminPanel() {
  const { state, dispatch } = useApp();
  const { data } = state;
  const [current, setCurrent] = useState(TABS[0]);
  const [status, setStatus] = useState('');
  const { Section } = current;

  const reset = () => {
    if (window.confirm('¿Restablecer los datos de ejemplo? Se vaciará la lista de cotización y se perderán los cambios de administración.')) {
      dispatch({ type: 'reset' });
    }
  };

  return (
    <div className="admin-page">
      <div className="page-head row-head">
        <div>
          <p className="eyebrow">Espacio del operador</p>
          <h1>Administración</h1>
          <p className="lead">Catálogo, fuentes y revisión de datos en un solo lugar.</p>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Restablecer datos de ejemplo
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'operator/set', value: false })}>
            Salir de la demostración
          </button>
        </div>
      </div>

      <div className="notice">
        <strong>Sesión simulada, sin autenticación real.</strong> Los cambios se guardan en este navegador y solo afectan a
        «Mi cotización»: el catálogo y las tiendas muestran los datos del servidor. No se ejecutan recolectores; las
        ejecuciones e historiales son ejemplos.
      </div>

      <div className="stats">
        <div>
          <strong>{data.stores.length}</strong>
          <span>Tiendas</span>
        </div>
        <div>
          <strong>{data.branches.length}</strong>
          <span>Sucursales ilustrativas</span>
        </div>
        <div>
          <strong>
            {visibleProducts(data).length} / {data.products.length}
          </strong>
          <span>Productos publicados</span>
        </div>
        <div>
          <strong>{data.offers.filter((o) => o.matchStatus === 'pending').length}</strong>
          <span>Asociaciones por revisar</span>
        </div>
      </div>

      <nav className="admin-tabs" aria-label="Secciones de administración">
        {TABS.map((tab) => (
          <button
            type="button"
            key={tab.label}
            className={tab === current ? 'active' : ''}
            aria-pressed={tab === current}
            onClick={() => {
              setCurrent(tab);
              setStatus('');
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <p className="status" role="status">
        {status}
      </p>

      <Section announce={setStatus} />
    </div>
  );
}
