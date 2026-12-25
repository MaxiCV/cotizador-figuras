import { useState, type FormEvent, type ReactNode } from 'react';
import type { Result } from '@cotizador/shared/validation';

/** Texto de un campo del formulario, sin espacios sobrantes. */
export const fieldText = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

interface EditorFormProps {
  /** Nombre accesible del formulario. */
  label: string;
  title: string;
  submitLabel: string;
  onSave: (form: FormData) => Result;
  onCancel: () => void;
  children: ReactNode;
}

/** Formulario de alta o edición. Si el cambio se rechaza, muestra el motivo y conserva lo escrito. */
export function EditorForm({ label, title, submitLabel, onSave, onCancel, children }: EditorFormProps) {
  const [error, setError] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = onSave(new FormData(event.currentTarget));
    setError(result.ok ? '' : result.error);
  };

  return (
    <form className="card editor" onSubmit={submit} aria-label={label}>
      <h3>{title}</h3>
      <div className="form-grid">{children}</div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="btn btn-primary">{submitLabel}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
