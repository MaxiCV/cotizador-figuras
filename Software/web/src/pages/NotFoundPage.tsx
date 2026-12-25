import { Link } from 'react-router';
import { EmptyState } from '../components/ui';

export function NotFoundPage() {
  return (
    <EmptyState title="Página no encontrada">
      <p>La dirección no existe en este prototipo.</p>
      <Link to="/" className="btn btn-primary">
        Ir al catálogo
      </Link>
    </EmptyState>
  );
}
