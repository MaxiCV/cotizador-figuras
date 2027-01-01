import { useApp } from '../../state/AppContext';
import { AdminLogin } from './AdminLogin';
import { AdminPanel } from './AdminPanel';

/** Al salir o restablecer el ejemplo, el panel se desmonta y se descarta cualquier formulario abierto. */
export function AdminPage() {
  const { state } = useApp();
  return state.operator ? <AdminPanel /> : <AdminLogin />;
}
