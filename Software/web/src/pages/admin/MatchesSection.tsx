import { useState } from 'react';
import { EmptyState } from '../../components/ui';
import { adminOffers, type AdminOfferView } from '@cotizador/shared/domain/publication';
import { useApp } from '../../state/AppContext';
import type { Product } from '@cotizador/shared/types';

interface MatchReviewProps {
  offer: AdminOfferView;
  products: Product[];
  onConfirm: (productId: string) => void;
  onReject: () => void;
}

function MatchReview({ offer, products, onConfirm, onReject }: MatchReviewProps) {
  const [productId, setProductId] = useState(offer.productId);
  const [verified, setVerified] = useState(false);
  const product = products.find((p) => p.id === productId);

  return (
    <article className="card review-card">
      <p className="eyebrow">
        {offer.storeName} · {offer.seller ?? 'Venta directa'}
      </p>
      <h3>{offer.sourceTitle}</h3>
      <p className="muted">Confirma solo cuando puedas identificar la misma variante. Un título ambiguo no basta.</p>
      <label className="field">
        Producto propuesto para {offer.id}
        <select
          value={productId}
          onChange={(event) => {
            setProductId(event.target.value);
            setVerified(false);
          }}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {product && (
        <p className="variant-details">
          {[product.brand, product.franchise, product.model, product.scale, product.edition].filter(Boolean).join(' · ')}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} />
        Verifiqué marca, modelo, escala y edición en este ejemplo.
      </label>
      <div className="actions">
        <button type="button" className="btn btn-primary" disabled={!verified} onClick={() => onConfirm(productId)}>
          Confirmar asociación
        </button>
        <button type="button" className="btn btn-ghost" onClick={onReject}>
          Rechazar asociación
        </button>
      </div>
    </article>
  );
}

export function MatchesSection({ announce }: { announce: (message: string) => void }) {
  const { state, editCatalog } = useApp();
  const { data } = state;
  const pending = adminOffers(data).filter((o) => o.matchStatus === 'pending');

  const confirm = (offerId: string, productId: string) => {
    const result = editCatalog({ type: 'match/confirm', offerId, productId });
    announce(result.ok ? 'Asociación confirmada. Se aplican las reglas de publicación de la oferta.' : result.error);
  };

  const reject = (offerId: string) => {
    const result = editCatalog({ type: 'match/reject', offerId });
    announce(result.ok ? 'Asociación rechazada. La oferta permanece oculta.' : result.error);
  };

  return (
    <section aria-labelledby="admin-matches">
      <h2 id="admin-matches">Asociaciones por revisar</h2>
      <p className="muted">Las publicaciones pendientes se mantienen fuera del comparador hasta confirmar su variante.</p>
      <div className="review-grid">
        {pending.map((offer) => (
          <MatchReview
            key={offer.id}
            offer={offer}
            products={data.products}
            onConfirm={(productId) => confirm(offer.id, productId)}
            onReject={() => reject(offer.id)}
          />
        ))}
      </div>
      {pending.length === 0 && <EmptyState title="No quedan asociaciones pendientes" />}
    </section>
  );
}
