import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { historiesQuery, productQuery } from '../api/queries';
import { useApp } from '../state/AppContext';
import type { OfferDetail, ProductDetail } from '@cotizador/shared/api';
import { scopeLabel } from '@cotizador/shared/domain/publication';
import { MAX_QUANTITY, quantityOf, type AddResult } from '@cotizador/shared/domain/quote';
import { formatCLP, formatDateTime } from '@cotizador/shared/domain/format';
import { AvailabilityBadge, EmptyState, LoadStatus, ProductThumb, StoreKindTag } from '../components/ui';
import { PriceHistoryChart } from '../components/PriceHistoryChart';

/** Qué anunciar según lo que de verdad ocurrió al agregar. */
const ADD_MESSAGES: Record<AddResult, (offer: string) => string> = {
  added: (offer) => `Se agregó ${offer} a tu cotización.`,
  capped: (offer) => `No se agregó: ya tienes ${MAX_QUANTITY} unidades de ${offer}, el máximo por oferta.`,
  unavailable: (offer) => `No se agregó: la oferta de ${offer} ya no está disponible.`,
};

function OffersTable({ product, offers }: { product: ProductDetail; offers: OfferDetail[] }) {
  const { state, addToQuote } = useApp();
  const [status, setStatus] = useState('');

  const add = (offer: OfferDetail) => {
    setStatus(ADD_MESSAGES[addToQuote(offer.id)](`${product.name} (${offer.store.name})`));
  };

  if (offers.length === 0) {
    return (
      <EmptyState title="Sin ofertas disponibles por ahora">
        <p>Este producto no tiene ofertas publicadas en este momento. Puedes volver al catálogo para explorar otros productos.</p>
      </EmptyState>
    );
  }

  return (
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
              const scope = scopeLabel(offer.branch);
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
                  <td data-label="Ámbito">{scope}</td>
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
                      onClick={() => add(offer)}
                      aria-label={`Agregar oferta de ${store.name}, ${scope}, a la cotización`}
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
  );
}

function PriceHistory({ offers }: { offers: OfferDetail[] }) {
  const histories = useQuery(historiesQuery(offers.map((offer) => offer.id)));
  const series = histories.data
    ?.map(({ observations }, index) => {
      const { id, store, branch } = offers[index];
      return { id, label: `${store.name} · ${scopeLabel(branch)}`, points: observations };
    })
    .filter((s) => s.points.length > 0);
  if (series?.length === 0) return null;

  return (
    <section aria-labelledby="history-title" className="section">
      <h2 id="history-title">Historial de precios (ilustrativo)</h2>
      <p className="muted small">Observaciones semanales ficticias de las ofertas publicadas.</p>
      {series ? (
        <PriceHistoryChart series={series} />
      ) : (
        <LoadStatus query={histories} loading="Cargando historial…" failed="No se pudo cargar el historial" />
      )}
    </section>
  );
}

export function ProductPage() {
  const { productId = '' } = useParams();
  const query = useQuery(productQuery(productId));

  if (query.error?.code === 'no-encontrado') {
    return (
      <EmptyState title="Producto no encontrado">
        <Link to="/" className="btn">
          Volver al catálogo
        </Link>
      </EmptyState>
    );
  }
  if (!query.data) {
    return <LoadStatus query={query} loading="Cargando producto…" failed="No se pudo cargar el producto" />;
  }

  const { product, offers } = query.data;
  const attributes: [string, string | null][] = [
    ['Marca', product.brand],
    ['Franquicia', product.franchise],
    ['Tipo', product.type.name],
    ['Modelo', product.model],
    ['Escala / tamaño', product.scale],
    ['Edición', product.edition],
  ];

  return (
    <article className="product-page">
      <nav aria-label="Ruta de navegación" className="breadcrumb">
        <Link to="/">Catálogo</Link> <span aria-hidden="true">/</span> <span>{product.line.name}</span>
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
        <OffersTable product={product} offers={offers} />
      </section>

      {offers.length > 0 && <PriceHistory offers={offers} />}
    </article>
  );
}
