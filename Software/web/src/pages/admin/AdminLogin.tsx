import { useApp } from '../../state/AppContext';

export function AdminLogin() {
  const { dispatch } = useApp();
  return (
    <section className="card admin-entry">
      <p className="eyebrow">Espacio del operador</p>
      <h1>Administración demostrativa</h1>
      <p>Gestiona las tiendas y sucursales del ejemplo, revisa variantes y consulta el registro de recolecciones.</p>
      <div className="notice">
        <strong>Acceso simulado.</strong> No hay autenticación real. Los cambios se guardan únicamente en este navegador y
        no modifican el catálogo ni las tiendas del sitio.
      </div>
      <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'operator/set', value: true })}>
        Entrar a la demostración
      </button>
    </section>
  );
}
