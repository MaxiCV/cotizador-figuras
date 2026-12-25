import { formatDateTime } from '@cotizador/shared/domain/format';
import { storeName } from '@cotizador/shared/domain/publication';
import { useApp } from '../../state/AppContext';
import type { RunStatus } from '@cotizador/shared/types';

const RUN_STATUS_LABEL: Record<RunStatus, string> = { ok: 'Completa', parcial: 'Parcial', fallida: 'Fallida' };

export function RunsSection() {
  const { data } = useApp().state;
  const runs = [...data.runs].sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  return (
    <section aria-labelledby="admin-runs">
      <h2 id="admin-runs">Registro de recolecciones simuladas</h2>
      <p className="muted">Los errores se muestran únicamente en esta vista del operador.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Fuente</th>
              <th scope="col">Inicio / término</th>
              <th scope="col">Estado</th>
              <th scope="col">Ofertas leídas</th>
              <th scope="col">Errores</th>
              <th scope="col">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.id}>
                <th scope="row">{storeName(data, run.storeId)}</th>
                <td className="small">
                  {formatDateTime(run.startedAt)}
                  <br />
                  {formatDateTime(run.finishedAt)}
                </td>
                <td>
                  <span className={`tag ${run.status === 'ok' ? 'tag-ok' : 'tag-warning'}`}>
                    {RUN_STATUS_LABEL[run.status]}
                  </span>
                </td>
                <td>{run.offersRead}</td>
                <td>{run.errors}</td>
                <td>{run.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
