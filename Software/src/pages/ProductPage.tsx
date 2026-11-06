import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApp } from '../state/AppContext';
import { findStore, publishableOffers, scopeLabel } from '../domain/publication';
import { formatCLP, formatDateTime } from '../domain/format';
import { AvailabilityBadge, EmptyState, ProductThumb, StoreKindTag } from '../components/ui';
import { PriceHistoryChart, type ChartSeries } from '../components/PriceHistoryChart';

export function ProductPage() {
  const { productId } = useParams();
  const { state, dispatch } = useApp();
  const { data } = state;
  const [status, setStatus] = useState('');
  const product = data.products.find((p) => p.id === productId);

  if (!product) {
    return (
      <EmptyState title="Producto no encontrado">
        <Link to="/" className="btn">
          Volver al catálogo
        </Link>
      </EmptyState>
    );
  }

  const offers = publishableOffers(data, product.id);
  const quantityInQuote = (offerId: string) => state.quote.find((i) => i.offerId === offerId)?.quantity ?? 0;

  const series: ChartSeries[] = offers
    .map((offer) => ({
      id: offer.id,
      label: `${findStore(data, offer.storeId)?.name ?? '—'} · ${scopeLabel(offer, data)}`,
      points: data.observations
        .filter((o) => o.offerId === offer.id)
        .sort((a, b) => a.observedAt.localeCompare(b.observedAt)),
    }))
    .filter((s) => s.points.length > 0);

  const attributes: [string, string | undefined][] = [
    ['Marca', product.brand],
    ['Franquicia', product.franchise],
    ['Tipo', product.type],
    ['Modelo', product.model],
    ['Escala / tamaño', product.scale],
    ['Edición', product.edition],
  ];

  const add = (offerId: string, storeName: string) => {
    dispatch({ type: 'quote/add', offerId });
    setStatus(`Se agregó ${product.name} (${storeName}) a tu cotización.`);
  };

  return (
    <article className="product-page">
      <nav aria-label="Ruta de navegación" className="breadcrumb">
        <Link to="/">Catálogo</Link> <span aria-hidden="true">/</span> <span>{product.line}</span>
      </nav>

      <div className="product-hero">
        <ProductThumb line={product.line} label={product.name} size="lg" />
        <div>
          <p className="eyebrow">
            {product.brand} · {product.franchise}
          </p>
          <h1>{product.name}</h1>
          <p>{product.description}</p>
          <dl className="attributes">
            {attributes
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        </div>
      </div>

      <section aria-labelledby="offers-title" className="section">
        <h2 id="offers-title">Ofertas comparables</h2>
        {offers.length === 0 ? (
          <EmptyState title="Sin ofertas disponibles por ahora">
            <p>Este producto no tiene ofertas publicadas en este momento. Puedes volver al catálogo para explorar otros productos.</p>
          </EmptyState>
        ) : (
          <>
            <p className="muted small">
              Ordenadas de menor a mayor precio. Las ofertas sin datos o informadas como agotadas no se muestran. Cuando la
              tienda no informa stock, se muestra solo el precio.
            </p>
            <div className="table-wrap">
              <table className="offers-table" aria-label="Ofertas comparables">
                <thead>
                  <tr>
                    <th scope="col">Tienda</th>
                    <th scope="col">Ámbito</th>
                    <th scope="col">Precio</th>
                    <th scope="col">Disponibilidad</th>
                    <th scope="col">Envío o retiro (informativo)</th>
                    <th scope="col">Actualizado</th>
                    <th scope="col">
                      <span className="visually-hidden">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {offers.map((offer, index) => {
                    const store = findStore(data, offer.storeId)!;
                    const inQuote = quantityInQuote(offer.id);
                    return (
                      <tr key={offer.id} className={index === 0 ? 'best' : undefined}>
                        <td data-label="Tienda">
                          <a href={offer.url} target="_blank" rel="noopener noreferrer">
                            {store.name}
                            <span className="visually-hidden"> (abre el sitio de la tienda en otra pestaña)</span>
                          </a>
                          <div>
                            <StoreKindTag kind={store.kind} />
                          </div>
                          {offer.seller && <div className="muted small">Vende: {offer.seller}</div>}
                        </td>
                        <td data-label="Ámbito">{scopeLabel(offer, data)}</td>
                        <td data-label="Precio">
                          <strong className="price">{formatCLP(offer.price!)}</strong>
                          {index === 0 && offers.length > 1 && <div className="tag tag-best">Menor precio</div>}
                        </td>
                        <td data-label="Disponibilidad">
                          <AvailabilityBadge availability={offer.availability} />
                        </td>
                        <td data-label="Envío o retiro" className="small">
                          {offer.shippingInfo ?? <span className="muted">No informado</span>}
                        </td>
                        <td data-label="Actualizado" className="small">
                          <time dateTime={offer.observedAt}>{formatDateTime(offer.observedAt)}</time>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => add(offer.id, store.name)}
                            aria-label={`Agregar oferta de ${store.name}, ${scopeLabel(offer, data)}, a la cotización`}
                          >
                            Agregar
                          </button>
                          {inQuote > 0 && <div className="muted small">En tu lista: {inQuote}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p role="status" className="status">
              {status}{' '}
              {status && (
                <Link to="/cotizacion" className="link-strong">
                  Ver cotización
                </Link>
              )}
            </p>
          </>
        )}
      </section>

      {series.length > 0 && (
        <section aria-labelledby="history-title" className="section">
          <h2 id="history-title">Historial de precios (ilustrativo)</h2>
          <p className="muted small">Observaciones semanales ficticias de las ofertas publicadas.</p>
          <PriceHistoryChart series={series} />
        </section>
      )}
    </article>
  );
}
