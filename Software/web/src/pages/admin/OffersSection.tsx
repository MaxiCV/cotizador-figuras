import { PriceHistoryChart } from '../../components/PriceHistoryChart';
import { formatCLP, formatDateTime } from '@cotizador/shared/domain/format';
import { offerHistory } from '@cotizador/shared/domain/history';
import { adminOffers } from '@cotizador/shared/domain/publication';
import { useApp } from '../../state/AppContext';

export function OffersSection() {
  const { data } = useApp().state;

  return (
    <section aria-labelledby="admin-offers">
      <h2 id="admin-offers">Ofertas e historial conservado</h2>
      <p className="muted">
        Incluye publicaciones ocultas. Retirar una oferta de la comparación no borra sus observaciones.
      </p>
      <div className="admin-list">
        {adminOffers(data).map((offer) => {
          const points = offerHistory(data, offer.id);
          return (
            <details key={offer.id} className="card offer-audit">
              <summary>
                <span>
                  <strong>{offer.sourceTitle}</strong>
                  <span className="muted small">
                    {offer.storeName} · {offer.scopeLabel} ·{' '}
                    {offer.price === null ? 'Sin precio actual' : formatCLP(offer.price)}
                  </span>
                </span>
                <span className={`tag ${offer.hiddenReason ? 'tag-warning' : 'tag-ok'}`}>{offer.statusLabel}</span>
              </summary>
              <div className="audit-body">
                <p className="small">
                  Última observación: {formatDateTime(offer.observedAt)}. {points.length} observaciones conservadas.
                </p>
                <PriceHistoryChart series={[{ id: offer.id, label: `${offer.storeName} · ${offer.id}`, points }]} />
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
