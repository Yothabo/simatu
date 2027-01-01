import type { HTMLAttributes, ReactNode } from 'react';
import './Badge.css';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  tone?: BadgeTone;
}

export default function Badge({ children, tone = 'neutral', className = '', ...props }: BadgeProps) {
  return <span {...props} className={['simatu-ui-badge', `simatu-ui-badge--${tone}`, className].filter(Boolean).join(' ')}>{children}</span>;
}
