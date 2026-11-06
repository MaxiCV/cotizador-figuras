import { useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { formatCLP, formatDateTime } from '../domain/format';
import { HIDDEN_REASON_LABEL, hiddenReason, scopeLabel, visibleProducts } from '../domain/publication';
import { EmptyState, StoreKindTag } from '../components/ui';
import { PriceHistoryChart } from '../components/PriceHistoryChart';
import type { Branch, Product, Offer, Store, StoreKind } from '../types';

type Tab = 'tiendas' | 'sucursales' | 'asociaciones' | 'recolecciones' | 'ofertas';
const TABS: [Tab, string][] = [['tiendas', 'Tiendas'], ['sucursales', 'Sucursales'], ['asociaciones', 'Asociaciones'], ['recolecciones', 'Recolecciones'], ['ofertas', 'Ofertas e historial']];
const value = (form: FormData, field: string) => String(form.get(field) ?? '').trim();

function StoreForm({ store, onSave, onCancel }: { store?: Store; onSave: (store: Store) => void; onCancel: () => void }) {
  const [error, setError] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = value(form, 'name');
    const description = value(form, 'description');
    const website = value(form, 'website');
    if (!name || !description || !/^https?:\/\//i.test(website)) {
      setError('Completa el nombre, la descripción y una dirección web que comience con https:// o http://.');
      return;
    }
    onSave({ id: store?.id ?? `tienda-${crypto.randomUUID()}`, name, description, website, kind: value(form, 'kind') as StoreKind, sellsOnline: form.has('online') });
  };
  return <form className="card editor" onSubmit={submit} aria-label={store ? 'Editar tienda' : 'Nueva tienda'}>
    <h3>{store ? `Editar ${store.name}` : 'Nueva tienda'}</h3>
    <div className="form-grid">
      <label className="field">Nombre de la tienda<input name="name" required maxLength={80} defaultValue={store?.name} /></label>
      <label className="field">Tipo de tienda<select name="kind" defaultValue={store?.kind ?? 'especializada'}><option value="especializada">Especializada</option><option value="multitienda">Multitienda</option></select></label>
      <label className="field span-all">Sitio web<input name="website" type="url" required placeholder="https://ejemplo.cl" defaultValue={store?.website} /></label>
      <label className="field span-all">Descripción<textarea name="description" required maxLength={300} rows={2} defaultValue={store?.description} /></label>
      <label className="check"><input name="online" type="checkbox" defaultChecked={store?.sellsOnline ?? true} /> Vende online</label>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions"><button className="btn btn-primary">Guardar tienda</button><button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button></div>
  </form>;
}

function BranchForm({ branch, stores, onSave, onCancel }: { branch?: Branch; stores: Store[]; onSave: (branch: Branch) => void; onCancel: () => void }) {
  const [error, setError] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result: Branch = { id: branch?.id ?? `sucursal-${crypto.randomUUID()}`, storeId: branch?.storeId ?? value(form, 'storeId'), name: value(form, 'name'), address: value(form, 'address'), commune: value(form, 'commune'), region: value(form, 'region'), hours: value(form, 'hours') };
    if (Object.values(result).some((field) => !field) || !stores.some((s) => s.id === result.storeId)) {
      setError('Completa todos los campos y selecciona una tienda registrada.');
      return;
    }
    onSave(result);
  };
  return <form className="card editor" onSubmit={submit} aria-label={branch ? 'Editar sucursal' : 'Nueva sucursal'}>
    <h3>{branch ? `Editar ${branch.name}` : 'Nueva sucursal ilustrativa'}</h3>
    <div className="form-grid">
      <label className="field">Tienda de la sucursal<select name="storeId" required defaultValue={branch?.storeId ?? ''} disabled={Boolean(branch)}><option value="" disabled>Selecciona una tienda</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="field">Nombre de la sucursal<input name="name" required maxLength={80} defaultValue={branch?.name} /></label>
      <label className="field span-all">Dirección ilustrativa<input name="address" required maxLength={160} defaultValue={branch?.address} /></label>
      <label className="field">Comuna<input name="commune" required maxLength={80} defaultValue={branch?.commune} /></label>
      <label className="field">Región<input name="region" required maxLength={80} defaultValue={branch?.region} /></label>
      <label className="field span-all">Horario ilustrativo<input name="hours" required maxLength={160} defaultValue={branch?.hours} /></label>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions"><button className="btn btn-primary">Guardar sucursal</button><button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button></div>
  </form>;
}

function MatchReview({ offer, products, onConfirm, onReject }: { offer: Offer; products: Product[]; onConfirm: (id: string) => void; onReject: () => void }) {
  const [productId, setProductId] = useState(offer.productId);
  const [verified, setVerified] = useState(false);
  const product = products.find((p) => p.id === productId);
  return <article className="card review-card">
    <p className="eyebrow">{offer.storeId} · {offer.seller ?? 'Venta directa'}</p>
    <h3>{offer.sourceTitle}</h3>
    <p className="muted">Confirma solo cuando puedas identificar la misma variante. Un título ambiguo no basta.</p>
    <label className="field">Producto propuesto para {offer.id}<select value={productId} onChange={(event) => { setProductId(event.target.value); setVerified(false); }}>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    {product && <p className="variant-details">{[product.brand, product.franchise, product.model, product.scale, product.edition].filter(Boolean).join(' · ')}</p>}
    <label className="check"><input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} /> Verifiqué marca, modelo, escala y edición en este ejemplo.</label>
    <div className="actions"><button type="button" className="btn btn-primary" disabled={!verified} onClick={() => onConfirm(productId)}>Confirmar asociación</button><button type="button" className="btn btn-ghost" onClick={onReject}>Rechazar asociación</button></div>
  </article>;
}

export function AdminPage() {
  const { state, dispatch } = useApp();
  const { data } = state;
  const [tab, setTab] = useState<Tab>('tiendas');
  const [editingStore, setEditingStore] = useState<Store | 'new' | null>(null);
  const [editingBranch, setEditingBranch] = useState<Branch | 'new' | null>(null);
  const [status, setStatus] = useState('');
  const pending = data.offers.filter((o) => o.matchStatus === 'pending');

  if (!state.operator) return <section className="card admin-entry">
    <p className="eyebrow">Espacio del operador</p><h1>Administración demostrativa</h1>
    <p>Gestiona las tiendas y sucursales del ejemplo, revisa variantes y consulta el registro de recolecciones.</p>
    <div className="notice"><strong>Acceso simulado.</strong> No hay autenticación real. Los cambios se guardan únicamente en este navegador.</div>
    <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'operator/set', value: true })}>Entrar a la demostración</button>
  </section>;

  return <div className="admin-page">
    <div className="page-head row-head"><div><p className="eyebrow">Espacio del operador</p><h1>Administración</h1><p className="lead">Catálogo, fuentes y revisión de datos en un solo lugar.</p></div><button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'operator/set', value: false })}>Salir de la demostración</button></div>
    <div className="notice"><strong>Sesión simulada, sin autenticación real.</strong> No se consulta ninguna tienda ni se ejecutan recolectores. Las ejecuciones e historiales son ejemplos.</div>
    <div className="stats"><div><strong>{data.stores.length}</strong><span>Tiendas</span></div><div><strong>{data.branches.length}</strong><span>Sucursales ilustrativas</span></div><div><strong>{visibleProducts(data).length} / {data.products.length}</strong><span>Productos publicados</span></div><div><strong>{pending.length}</strong><span>Asociaciones por revisar</span></div></div>
    <nav className="admin-tabs" aria-label="Secciones de administración">{TABS.map(([id, label]) => <button type="button" key={id} className={id === tab ? 'active' : ''} aria-pressed={id === tab} onClick={() => { setTab(id); setStatus(''); setEditingStore(null); setEditingBranch(null); }}>{label}</button>)}</nav>
    <p className="status" role="status">{status}</p>

    {tab === 'tiendas' && <section aria-labelledby="admin-stores"><div className="row-head"><h2 id="admin-stores">Tiendas registradas</h2><button type="button" className="btn btn-primary" onClick={() => setEditingStore('new')}>Nueva tienda</button></div>
      {editingStore && <StoreForm key={editingStore === 'new' ? 'new' : editingStore.id} store={editingStore === 'new' ? undefined : editingStore} onCancel={() => setEditingStore(null)} onSave={(store) => { dispatch({ type: 'store/upsert', store }); setEditingStore(null); setStatus(`Tienda ${store.name} guardada.`); }} />}
      <div className="admin-list">{data.stores.map((store) => <article className="card admin-list-row" key={store.id}><div><h3>{store.name}</h3><StoreKindTag kind={store.kind} /><p className="muted small">{store.description}</p></div><div className="actions"><button type="button" className="btn" onClick={() => setEditingStore(store)} aria-label={`Editar tienda ${store.name}`}>Editar</button><button type="button" className="btn btn-danger" aria-label={`Eliminar tienda ${store.name}`} onClick={() => { if (window.confirm(`¿Eliminar ${store.name} y sus sucursales del ejemplo? Sus ofertas se ocultarán y el historial se conservará.`)) { dispatch({ type: 'store/delete', storeId: store.id }); setEditingStore(null); setStatus(`Tienda ${store.name} eliminada. Historial conservado.`); } }}>Eliminar</button></div></article>)}</div>
      {data.stores.length === 0 && <EmptyState title="Sin tiendas registradas"><p>Crea una tienda o restablece los datos de ejemplo.</p></EmptyState>}
    </section>}

    {tab === 'sucursales' && <section aria-labelledby="admin-branches"><div className="row-head"><h2 id="admin-branches">Sucursales ilustrativas</h2><button type="button" className="btn btn-primary" disabled={data.stores.length === 0} onClick={() => setEditingBranch('new')}>Nueva sucursal</button></div>
      {data.stores.length === 0 && <p>Registra una tienda antes de crear sucursales.</p>}
      {editingBranch && <BranchForm key={editingBranch === 'new' ? 'new' : editingBranch.id} branch={editingBranch === 'new' ? undefined : editingBranch} stores={data.stores} onCancel={() => setEditingBranch(null)} onSave={(branch) => { dispatch({ type: 'branch/upsert', branch }); setEditingBranch(null); setStatus(`Sucursal ${branch.name} guardada.`); }} />}
      <div className="admin-list">{data.branches.map((branch) => <article className="card admin-list-row" key={branch.id}><div><p className="eyebrow">{data.stores.find((s) => s.id === branch.storeId)?.name}</p><h3>{branch.name}</h3><p className="muted small">{branch.address}, {branch.commune}, {branch.region}</p><p className="muted small">{branch.hours}</p></div><div className="actions"><button type="button" className="btn" aria-label={`Editar ${branch.name} de ${branch.storeId}`} onClick={() => setEditingBranch(branch)}>Editar</button><button type="button" className="btn btn-danger" aria-label={`Eliminar ${branch.name} de ${branch.storeId}`} onClick={() => { if (window.confirm(`¿Eliminar ${branch.name} del ejemplo? Sus ofertas físicas se ocultarán.`)) { dispatch({ type: 'branch/delete', branchId: branch.id }); setEditingBranch(null); setStatus('Sucursal eliminada. Las ofertas online permanecen independientes.'); } }}>Eliminar</button></div></article>)}</div>
      {data.branches.length === 0 && <EmptyState title="Sin sucursales registradas" />}
    </section>}

    {tab === 'asociaciones' && <section aria-labelledby="admin-matches"><h2 id="admin-matches">Asociaciones por revisar</h2><p className="muted">Las publicaciones pendientes se mantienen fuera del comparador hasta confirmar su variante.</p><div className="review-grid">{pending.map((offer) => <MatchReview key={offer.id} offer={offer} products={data.products} onConfirm={(productId) => { dispatch({ type: 'match/confirm', offerId: offer.id, productId }); setStatus('Asociación confirmada. Se aplican las reglas de publicación de la oferta.'); }} onReject={() => { dispatch({ type: 'match/reject', offerId: offer.id }); setStatus('Asociación rechazada. La oferta permanece oculta.'); }} />)}</div>{pending.length === 0 && <EmptyState title="No quedan asociaciones pendientes" />}</section>}

    {tab === 'recolecciones' && <section aria-labelledby="admin-runs"><h2 id="admin-runs">Registro de recolecciones simuladas</h2><p className="muted">Los errores se muestran únicamente en esta vista del operador.</p><div className="table-wrap"><table><thead><tr><th scope="col">Fuente</th><th scope="col">Inicio / término</th><th scope="col">Estado</th><th scope="col">Ofertas leídas</th><th scope="col">Errores</th><th scope="col">Detalle</th></tr></thead><tbody>{[...data.runs].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).map((run) => <tr key={run.id}><th scope="row">{data.stores.find((s) => s.id === run.storeId)?.name ?? `${run.storeId} (eliminada)`}</th><td className="small">{formatDateTime(run.startedAt)}<br />{formatDateTime(run.finishedAt)}</td><td><span className={`tag ${run.status === 'ok' ? 'tag-ok' : 'tag-warning'}`}>{run.status === 'ok' ? 'Completa' : run.status === 'parcial' ? 'Parcial' : 'Fallida'}</span></td><td>{run.offersRead}</td><td>{run.errors}</td><td>{run.message}</td></tr>)}</tbody></table></div></section>}

    {tab === 'ofertas' && <section aria-labelledby="admin-offers"><h2 id="admin-offers">Ofertas e historial conservado</h2><p className="muted">Incluye publicaciones ocultas. Retirar una oferta de la comparación no borra sus observaciones.</p><div className="admin-list">{data.offers.map((offer) => { const reason = hiddenReason(offer, data); const points = data.observations.filter((p) => p.offerId === offer.id).sort((a, b) => a.observedAt.localeCompare(b.observedAt)); return <details key={offer.id} className="card offer-audit"><summary><span><strong>{offer.sourceTitle}</strong><span className="muted small">{offer.storeId} · {scopeLabel(offer, data)} · {offer.price === null ? 'Sin precio actual' : formatCLP(offer.price)}</span></span><span className={`tag ${reason ? 'tag-warning' : 'tag-ok'}`}>{reason ? HIDDEN_REASON_LABEL[reason] : 'Publicada'}</span></summary><div className="audit-body"><p className="small">Última observación: {formatDateTime(offer.observedAt)}. {points.length} observaciones conservadas.</p><PriceHistoryChart series={[{ id: offer.id, label: `${offer.storeId} · ${offer.id}`, points }]} /></div></details>; })}</div></section>}
  </div>;
}
