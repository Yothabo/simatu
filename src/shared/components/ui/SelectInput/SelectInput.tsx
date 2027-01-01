import type { SelectHTMLAttributes } from 'react';
import '../Control.css';
import './SelectInput.css';

export interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export default function SelectInput({ invalid = false, className = '', ...props }: SelectInputProps) {
  return (
    <select
      {...props}
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={['simatu-ui-control', 'simatu-ui-select', invalid ? 'simatu-ui-control--invalid' : '', className].filter(Boolean).join(' ')}
    />
  );
}
