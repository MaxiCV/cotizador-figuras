import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApp } from '../state/AppContext';
import { publishableOffers } from '@cotizador/shared/domain/publication';
import { MAX_QUANTITY, quantityOf, type AddResult } from '@cotizador/shared/domain/quote';
import { formatCLP, formatDateTime } from '@cotizador/shared/domain/format';
import { offerHistory, type HistorySeries } from '@cotizador/shared/domain/history';
import { AvailabilityBadge, EmptyState, ProductThumb, StoreKindTag } from '../components/ui';
import { PriceHistoryChart } from '../components/PriceHistoryChart';

/** Qué anunciar según lo que de verdad ocurrió al agregar. */
const ADD_MESSAGES: Record<AddResult, (offer: string) => string> = {
  added: (offer) => `Se agregó ${offer} a tu cotización.`,
  capped: (offer) => `No se agregó: ya tienes ${MAX_QUANTITY} unidades de ${offer}, el máximo por oferta.`,
  unavailable: (offer) => `No se agregó: la oferta de ${offer} ya no está disponible.`,
};

export function ProductPage() {
  const { productId } = useParams();
  const { state, addToQuote } = useApp();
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

  const series: HistorySeries[] = offers
    .map((offer) => ({
      id: offer.id,
      label: `${offer.store.name} · ${offer.scopeLabel}`,
      points: offerHistory(data, offer.id),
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
    setStatus(ADD_MESSAGES[addToQuote(offerId)](`${product.name} (${storeName})`));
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
                    const { store } = offer;
                    const inQuote = quantityOf(state.quote, offer.id);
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
                        <td data-label="Ámbito">{offer.scopeLabel}</td>
                        <td data-label="Precio">
                          <strong className="price">{formatCLP(offer.price)}</strong>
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
                            aria-label={`Agregar oferta de ${store.name}, ${offer.scopeLabel}, a la cotización`}
                          >
                            Agregar
                          </button>
                          {inQuote > 0 && (
                            <div className="muted small">
                              En tu lista: {inQuote}
                              {inQuote >= MAX_QUANTITY && ' (máximo)'}
                            </div>
                          )}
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
