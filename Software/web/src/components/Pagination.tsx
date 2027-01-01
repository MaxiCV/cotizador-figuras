import type { MouseEvent } from 'react';
import { Link } from 'react-router';

interface PaginationProps {
  page: number;
  pageCount: number;
  /** Dirección de otra página. Son enlaces: se pueden compartir, abrir en otra pestaña y deshacer con Atrás. */
  linkTo: (page: number) => string;
  /** Avisa que se cambió de página en esta misma pestaña. */
  onChange: () => void;
}

export function Pagination({ page, pageCount, linkTo, onChange }: PaginationProps) {
  if (pageCount <= 1) return null;
  const changeHere = (event: MouseEvent) => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onChange();
  };
  return (
    <nav className="pagination" aria-label="Páginas del catálogo">
      {page > 1 && (
        <Link to={linkTo(page - 1)} rel="prev" className="btn" onClick={changeHere}>
          Anterior
        </Link>
      )}
      <span>
        Página {page} de {pageCount}
      </span>
      {page < pageCount && (
        <Link to={linkTo(page + 1)} rel="next" className="btn" onClick={changeHere}>
          Siguiente
        </Link>
      )}
    </nav>
  );
}
