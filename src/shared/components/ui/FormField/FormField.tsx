import type { ReactNode } from 'react';
import './FormField.css';

export interface FormFieldProps {
  id: string;
  label: string;
  children: ReactNode;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
}

export default function FormField({ id, label, children, hint, error, required = false, className = '' }: FormFieldProps) {
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={['simatu-ui-field', className].filter(Boolean).join(' ')}>
      <label className="simatu-ui-field__label" htmlFor={id}>
        {label}{required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children}
      {hint ? <p className="simatu-ui-field__hint" id={`${id}-hint`}>{hint}</p> : null}
      {error ? <p className="simatu-ui-field__error" id={`${id}-error`} role="alert">{error}</p> : null}
      {describedBy ? <span className="simatu-ui-field__description-link" hidden>{describedBy}</span> : null}
    </div>
  );
}
