import type { TextareaHTMLAttributes } from 'react';
import '../Control.css';
import './TextArea.css';

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export default function TextArea({ invalid = false, className = '', ...props }: TextAreaProps) {
  return (
    <textarea
      {...props}
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={['simatu-ui-control', 'simatu-ui-textarea', invalid ? 'simatu-ui-control--invalid' : '', className].filter(Boolean).join(' ')}
    />
  );
}
