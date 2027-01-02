import './ProviderAvatar.css';
import React from 'react';

interface ProviderAvatarProps {
  provider: string;
  avatar?: string;
  className?: string;
}

export default function ProviderAvatar({ provider, avatar, className = '' }: ProviderAvatarProps) {
  const initials = provider
    .trim()
    .split(/\\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toLocaleUpperCase() || '')
    .join('');

  return (
    <span className={`simatu-provider-avatar ${className}`} aria-hidden="true">
      <span className="simatu-provider-avatar-initials">{initials || '?'}</span>
      {avatar && <img src={avatar} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
    </span>
  );
}
