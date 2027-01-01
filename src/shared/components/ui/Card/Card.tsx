import type { HTMLAttributes, ReactNode } from 'react';
import './Card.css';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  as?: 'article' | 'section' | 'div';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  tone?: 'default' | 'muted' | 'transparent';
}

export default function Card({
  children,
  as = 'div',
  padding = 'md',
  tone = 'default',
  className = '',
  ...props
}: CardProps) {
  const Element = as;
  return (
    <Element
      {...props}
      className={['simatu-ui-card', `simatu-ui-card--${padding}`, `simatu-ui-card--${tone}`, className].filter(Boolean).join(' ')}
    >
      {children}
    </Element>
  );
}
