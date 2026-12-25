import { useState } from 'react';
import { EmptyState } from '../../components/ui';
import { storeName } from '@cotizador/shared/domain/publication';
import { useApp } from '../../state/AppContext';
import type { Result } from '@cotizador/shared/validation';
import type { Branch, Store } from '@cotizador/shared/types';
import { EditorForm, fieldText } from './EditorForm';

interface BranchFormProps {
  /** Falta si se crea una sucursal nueva. */
  branch: Branch | undefined;
  stores: Store[];
  onSave: (branch: Branch) => Result;
  onCancel: () => void;
}

function BranchForm({ branch, stores, onSave, onCancel }: BranchFormProps) {
  const save = (form: FormData) =>
    onSave({
      id: branch?.id ?? `sucursal-${crypto.randomUUID()}`,
      storeId: branch?.storeId ?? fieldText(form, 'storeId'),
      name: fieldText(form, 'name'),
      address: fieldText(form, 'address'),
      commune: fieldText(form, 'commune'),
      region: fieldText(form, 'region'),
      hours: fieldText(form, 'hours'),
    });

  return (
    <EditorForm
      label={branch ? 'Editar sucursal' : 'Nueva sucursal'}
      title={branch ? `Editar ${branch.name}` : 'Nueva sucursal ilustrativa'}
      submitLabel="Guardar sucursal"
      onSave={save}
      onCancel={onCancel}
    >
      <label className="field">
        Tienda de la sucursal
        <select name="storeId" required defaultValue={branch?.storeId ?? ''} disabled={Boolean(branch)}>
          <option value="" disabled>
            Selecciona una tienda
          </option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Nombre de la sucursal
        <input name="name" required maxLength={80} defaultValue={branch?.name} />
      </label>
      <label className="field span-all">
        Dirección ilustrativa
        <input name="address" required maxLength={160} defaultValue={branch?.address} />
      </label>
      <label className="field">
        Comuna
        <input name="commune" required maxLength={80} defaultValue={branch?.commune} />
      </label>
      <label className="field">
        Región
        <input name="region" required maxLength={80} defaultValue={branch?.region} />
      </label>
      <label className="field span-all">
        Horario ilustrativo
        <input name="hours" required maxLength={160} defaultValue={branch?.hours} />
      </label>
    </EditorForm>
  );
}

const NEW = 'nueva';

export function BranchesSection({ announce }: { announce: (message: string) => void }) {
  const { state, editCatalog } = useApp();
  const { data } = state;
  const { stores, branches } = data;
  // Se guarda el identificador y no la sucursal: si otra pestaña la elimina, su formulario se cierra solo.
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = branches.find((b) => b.id === editingId);

  const save = (branch: Branch) => {
    const result = editCatalog({ type: 'branch/upsert', branch });
    if (result.ok) {
      setEditingId(null);
      announce(`Sucursal ${branch.name} guardada.`);
    }
    return result;
  };

  const remove = (branch: Branch) => {
    if (!window.confirm(`¿Eliminar ${branch.name} del ejemplo? Sus ofertas físicas se ocultarán.`)) return;
    const result = editCatalog({ type: 'branch/delete', branchId: branch.id });
    announce(result.ok ? 'Sucursal eliminada. Las ofertas online permanecen independientes.' : result.error);
  };

  return (
    <section aria-labelledby="admin-branches">
      <div className="row-head">
        <h2 id="admin-branches">Sucursales ilustrativas</h2>
        <button
          type="button"
          className="btn btn-primary"
          disabled={stores.length === 0}
          onClick={() => setEditingId(NEW)}
        >
          Nueva sucursal
        </button>
      </div>
      {stores.length === 0 && <p>Registra una tienda antes de crear sucursales.</p>}

      {(editing || editingId === NEW) && (
        <BranchForm key={editingId} branch={editing} stores={stores} onSave={save} onCancel={() => setEditingId(null)} />
      )}

      <div className="admin-list">
        {branches.map((branch) => {
          const store = storeName(data, branch.storeId);
          return (
            <article className="card admin-list-row" key={branch.id}>
              <div>
                <p className="eyebrow">{store}</p>
                <h3>{branch.name}</h3>
                <p className="muted small">
                  {branch.address}, {branch.commune}, {branch.region}
                </p>
                <p className="muted small">{branch.hours}</p>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  aria-label={`Editar ${branch.name} de ${store}`}
                  onClick={() => setEditingId(branch.id)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  aria-label={`Eliminar ${branch.name} de ${store}`}
                  onClick={() => remove(branch)}
                >
                  Eliminar
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {branches.length === 0 && <EmptyState title="Sin sucursales registradas" />}
    </section>
  );
}
