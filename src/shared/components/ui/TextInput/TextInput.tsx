import type { InputHTMLAttributes } from 'react';
import '../Control.css';
import './TextInput.css';

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export default function TextInput({ invalid = false, className = '', ...props }: TextInputProps) {
  return (
    <input
      {...props}
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={['simatu-ui-control', invalid ? 'simatu-ui-control--invalid' : '', className].filter(Boolean).join(' ')}
    />
  );
}
