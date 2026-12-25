import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useApp } from '../state/AppContext';
import { clampQuantity, computeQuote, MAX_QUANTITY, MIN_QUANTITY, type QuoteLine } from '@cotizador/shared/domain/quote';
import { formatCLP, formatDateTime } from '@cotizador/shared/domain/format';
import { EmptyState, StoreKindTag } from '../components/ui';

/** Campo de cantidad: permite borrar y escribir libremente; aplica el valor válido al instante y normaliza al salir. */
function QuantityInput({ id, value, onCommit }: { id: string; value: number; onCommit: (q: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={MIN_QUANTITY}
      max={MAX_QUANTITY}
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== '' && clampQuantity(n) === n) onCommit(n);
      }}
      onBlur={() => {
        const q = draft.trim() === '' ? value : clampQuantity(Number(draft));
        setDraft(String(q));
        onCommit(q);
      }}
    />
  );
}

export function QuotePage() {
  const { state, dispatch } = useApp();
  const summary = computeQuote(state.data, state.quote);

  if (state.quote.length === 0) {
    return (
      <EmptyState title="Tu lista de cotización está vacía">
        <p>Agrega ofertas desde el detalle de un producto para comparar totales por tienda.</p>
        <Link to="/" className="btn btn-primary">
          Ir al catálogo
        </Link>
      </EmptyState>
    );
  }

  const setQuantity = (offerId: string, quantity: number) => dispatch({ type: 'quote/setQuantity', offerId, quantity });

  const renderQuantity = (line: QuoteLine) => {
    const { offerId, quantity } = line.item;
    const inputId = `qty-${offerId}`;
    return (
      <div className="qty">
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setQuantity(offerId, quantity - 1)}
          disabled={quantity <= MIN_QUANTITY}
          aria-label={`Disminuir cantidad de ${line.product.name}`}
        >
          −
        </button>
        <label htmlFor={inputId} className="visually-hidden">
          Cantidad de {line.product.name}
        </label>
        <QuantityInput id={inputId} value={quantity} onCommit={(q) => setQuantity(offerId, q)} />
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setQuantity(offerId, quantity + 1)}
          disabled={quantity >= MAX_QUANTITY}
          aria-label={`Aumentar cantidad de ${line.product.name}`}
        >
          +
        </button>
      </div>
    );
  };

  const removeButton = (offerId: string, name: string) => (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={() => dispatch({ type: 'quote/remove', offerId })}
      aria-label={`Quitar ${name} de la cotización`}
    >
      Quitar
    </button>
  );

  return (
    <div className="quote-page">
      <div className="page-head">
        <h1>Mi cotización</h1>
        <p className="lead">
          Totales referenciales con los precios publicados. No es una cotización comercial vinculante y no incluye costos de
          despacho.
        </p>
      </div>

      <div className="quote-layout">
        <div>
          {summary.groups.map((group) => {
            const shipping = [...new Set(group.lines.map((l) => l.offer.shippingInfo).filter(Boolean))];
            return (
              <section key={group.store.id} className="card quote-group" aria-labelledby={`g-${group.store.id}`}>
                <div className="store-card-head">
                  <h2 id={`g-${group.store.id}`}>{group.store.name}</h2>
                  <StoreKindTag kind={group.store.kind} />
                </div>
                <div className="table-wrap">
                  <table className="quote-table">
                    <thead>
                      <tr>
                        <th scope="col">Producto</th>
                        <th scope="col">Precio unitario</th>
                        <th scope="col">Cantidad</th>
                        <th scope="col">Subtotal</th>
                        <th scope="col">
                          <span className="visually-hidden">Acciones</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.lines.map((line) => (
                        <tr key={line.offer.id}>
                          <td data-label="Producto">
                            <Link to={`/producto/${line.product.id}`}>{line.product.name}</Link>
                            <div className="muted small">
                              {line.offer.scopeLabel}
                              {line.offer.seller && ` · Vende: ${line.offer.seller}`}
                            </div>
                            <div className="muted small">
                              Precio actualizado:{' '}
                              <time dateTime={line.offer.observedAt}>{formatDateTime(line.offer.observedAt)}</time>
                            </div>
                          </td>
                          <td data-label="Precio unitario">{formatCLP(line.offer.price)}</td>
                          <td data-label="Cantidad">{renderQuantity(line)}</td>
                          <td data-label="Subtotal" data-testid={`subtotal-${line.offer.id}`}>
                            <strong>{formatCLP(line.subtotal)}</strong>
                          </td>
                          <td>{removeButton(line.offer.id, line.product.name)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row" colSpan={3}>
                          Subtotal {group.store.name}
                        </th>
                        <td data-testid={`store-subtotal-${group.store.id}`}>
                          <strong>{formatCLP(group.subtotal)}</strong>
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
                {shipping.length > 0 && (
                  <p className="muted small shipping-note">
                    <strong>Envío o retiro (informativo, no incluido en el total):</strong> {shipping.join(' ')}
                  </p>
                )}
              </section>
            );
          })}

          {summary.unavailable.length > 0 && (
            <section className="card quote-group unavailable" aria-labelledby="unavailable-title">
              <h2 id="unavailable-title">Ofertas que ya no están disponibles</h2>
              <p className="muted small">No suman al total. Puedes quitarlas o buscar otra oferta del mismo producto.</p>
              <ul className="plain-list">
                {summary.unavailable.map(({ item, product, store }) => (
                  <li key={item.offerId}>
                    {product ? (
                      <>
                        <Link to={`/producto/${product.id}`}>{product.name}</Link>{' '}
                        <span className="muted small">
                          ({store?.name ?? 'Tienda no disponible'} · Oferta retirada de la comparación)
                        </span>
                      </>
                    ) : (
                      'Una oferta que ya no existe en el catálogo'
                    )}{' '}
                    {removeButton(item.offerId, product?.name ?? 'una oferta que ya no existe')}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="card quote-total" aria-labelledby="total-title">
          <h2 id="total-title">Resumen</h2>
          <dl>
            {summary.groups.map((g) => (
              <div key={g.store.id}>
                <dt>{g.store.name}</dt>
                <dd>{formatCLP(g.subtotal)}</dd>
              </div>
            ))}
            <div className="total-row">
              <dt>Total referencial</dt>
              <dd data-testid="quote-total" aria-live="polite">
                {formatCLP(summary.total)}
              </dd>
            </div>
          </dl>
          <p className="muted small">
            {summary.units} {summary.units === 1 ? 'unidad' : 'unidades'} en {summary.groups.length}{' '}
            {summary.groups.length === 1 ? 'tienda' : 'tiendas'}. Sin despacho.
          </p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              if (window.confirm('¿Vaciar la lista de cotización?')) dispatch({ type: 'quote/clear' });
            }}
          >
            Vaciar lista
          </button>
        </aside>
      </div>
    </div>
  );
}
