import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { directoryQuery, type DirectoryEntry } from '../api/queries';
import { EmptyState, LoadStatus, StoreKindTag } from '../components/ui';
import type { StoreKind } from '@cotizador/shared/types';

function StoreCard({ store }: { store: DirectoryEntry }) {
  return (
    <li className="card store-card">
      <div className="store-card-head">
        <h2>{store.name}</h2>
        <StoreKindTag kind={store.kind} />
      </div>
      <p>{store.description}</p>
      <section aria-label={`Información online de ${store.name}`} className="info-block">
        <h3>Online</h3>
        <p>
          {store.sellsOnline ? 'Vende online.' : 'Sin venta online.'}{' '}
          <a href={store.website} target="_blank" rel="noopener noreferrer">
            Sitio web<span className="visually-hidden"> de {store.name} (abre en otra pestaña)</span>
          </a>
        </p>
      </section>
      <section aria-label={`Sucursales de ${store.name}`} className="info-block">
        <h3>Sucursales (ilustrativas)</h3>
        {store.branches.length === 0 ? (
          <p className="muted">Sin sucursales registradas.</p>
        ) : (
          <ul className="branch-list">
            {store.branches.map((b) => (
              <li key={b.id}>
                <strong>{b.name}</strong>
                <span>
                  {b.address}, {b.commune}, Región {b.region}
                </span>
                <span className="muted small">{b.hours}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </li>
  );
}

export function StoresPage() {
  const directory = useQuery(directoryQuery);
  const [kind, setKind] = useState<'' | StoreKind>('');
  const stores = directory.data?.filter((store) => !kind || store.kind === kind);

  return (
    <div>
      <div className="page-head">
        <h1>Tiendas y sucursales</h1>
        <p className="lead">
          La información <strong>online</strong> corresponde al sitio web de cada tienda. La información <strong>física</strong>{' '}
          corresponde a sucursales; el stock por sucursal solo se muestra cuando la tienda lo informa.
        </p>
      </div>

      <div className="field inline">
        <label htmlFor="kind">Tipo de tienda</label>
        <select id="kind" value={kind} onChange={(e) => setKind(e.target.value as '' | StoreKind)}>
          <option value="">Todas</option>
          <option value="especializada">Especializadas</option>
          <option value="multitienda">Multitiendas</option>
        </select>
      </div>

      {!stores && (
        <LoadStatus query={directory} loading="Cargando tiendas…" failed="No se pudieron cargar las tiendas" />
      )}
      {stores?.length === 0 && <EmptyState title="No hay tiendas para mostrar" />}
      <ul className="store-grid">
        {stores?.map((store) => (
          <StoreCard key={store.id} store={store} />
        ))}
      </ul>
    </div>
  );
}
