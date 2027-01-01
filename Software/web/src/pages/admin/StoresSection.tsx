import { useState } from 'react';
import { EmptyState, StoreKindTag } from '../../components/ui';
import { useApp } from '../../state/AppContext';
import type { Result } from '@cotizador/shared/validation';
import type { Store, StoreKind } from '@cotizador/shared/types';
import { EditorForm, fieldText } from './EditorForm';

interface StoreFormProps {
  /** Falta si se crea una tienda nueva. */
  store: Store | undefined;
  onSave: (store: Store) => Result;
  onCancel: () => void;
}

function StoreForm({ store, onSave, onCancel }: StoreFormProps) {
  const save = (form: FormData) =>
    onSave({
      id: store?.id ?? `tienda-${crypto.randomUUID()}`,
      name: fieldText(form, 'name'),
      kind: fieldText(form, 'kind') as StoreKind,
      website: fieldText(form, 'website'),
      description: fieldText(form, 'description'),
      sellsOnline: form.has('online'),
    });

  return (
    <EditorForm
      label={store ? 'Editar tienda' : 'Nueva tienda'}
      title={store ? `Editar ${store.name}` : 'Nueva tienda'}
      submitLabel="Guardar tienda"
      onSave={save}
      onCancel={onCancel}
    >
      <label className="field">
        Nombre de la tienda
        <input name="name" required maxLength={80} defaultValue={store?.name} />
      </label>
      <label className="field">
        Tipo de tienda
        <select name="kind" defaultValue={store?.kind ?? 'especializada'}>
          <option value="especializada">Especializada</option>
          <option value="multitienda">Multitienda</option>
        </select>
      </label>
      <label className="field span-all">
        Sitio web
        <input name="website" type="url" required placeholder="https://ejemplo.cl" defaultValue={store?.website} />
      </label>
      <label className="field span-all">
        Descripción
        <textarea name="description" required maxLength={300} rows={2} defaultValue={store?.description} />
      </label>
      <div className="span-all">
        <label className="check">
          <input
            name="online"
            type="checkbox"
            defaultChecked={store?.sellsOnline ?? true}
            aria-describedby="online-hint"
          />
          Vende online
        </label>
        <p id="online-hint" className="muted small">
          Si no vende online, sus ofertas online se ocultan y su historial se conserva.
        </p>
      </div>
    </EditorForm>
  );
}

const NEW = 'nueva';

export function StoresSection({ announce }: { announce: (message: string) => void }) {
  const { state, editCatalog } = useApp();
  const { stores } = state.data;
  // Se guarda el identificador y no la tienda: si otra pestaña la elimina, su formulario se cierra solo.
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = stores.find((s) => s.id === editingId);

  const save = (store: Store) => {
    const result = editCatalog({ type: 'store/upsert', store });
    if (result.ok) {
      setEditingId(null);
      announce(`Tienda ${store.name} guardada.`);
    }
    return result;
  };

  const remove = (store: Store) => {
    const consequences = 'Sus ofertas se ocultarán y el historial se conservará.';
    if (!window.confirm(`¿Eliminar ${store.name} y sus sucursales del ejemplo? ${consequences}`)) return;
    const result = editCatalog({ type: 'store/delete', storeId: store.id });
    announce(result.ok ? `Tienda ${store.name} eliminada. Historial conservado.` : result.error);
  };

  return (
    <section aria-labelledby="admin-stores">
      <div className="row-head">
        <h2 id="admin-stores">Tiendas registradas</h2>
        <button type="button" className="btn btn-primary" onClick={() => setEditingId(NEW)}>
          Nueva tienda
        </button>
      </div>

      {(editing || editingId === NEW) && (
        <StoreForm key={editingId} store={editing} onSave={save} onCancel={() => setEditingId(null)} />
      )}

      <div className="admin-list">
        {stores.map((store) => (
          <article className="card admin-list-row" key={store.id}>
            <div>
              <h3>{store.name}</h3>
              <StoreKindTag kind={store.kind} />
              <p className="muted small">{store.description}</p>
            </div>
            <div className="actions">
              <button
                type="button"
                className="btn"
                aria-label={`Editar tienda ${store.name}`}
                onClick={() => setEditingId(store.id)}
              >
                Editar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                aria-label={`Eliminar tienda ${store.name}`}
                onClick={() => remove(store)}
              >
                Eliminar
              </button>
            </div>
          </article>
        ))}
      </div>
      {stores.length === 0 && (
        <EmptyState title="Sin tiendas registradas">
          <p>Crea una tienda o restablece los datos de ejemplo.</p>
        </EmptyState>
      )}
    </section>
  );
}
