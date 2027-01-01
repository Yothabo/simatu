import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaArrowLeft } from 'react-icons/fa';

const PAGE_TITLES: Record<string, string> = {
  '/saved': 'Saved Services',
  '/profile': 'My Profile',
  '/settings': 'Settings',
  '/help': 'Help & Support',
  '/contact': 'Contact Simatu',
  '/safety-services': 'Safety Services',
};

export default function ClientAccountPages() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const title = PAGE_TITLES[pathname] || PAGE_TITLES['/profile'];

  return (
    <main className="client-account-page">
      <header className="client-account-page__header">
        <button
          type="button"
          className="client-account-page__back"
          aria-label="Back to Moodboard"
          onClick={() => navigate('/')}
        >
          <FaArrowLeft aria-hidden="true" />
        </button>
        <h1 className="client-account-page__title">{title}</h1>
      </header>
      <style>{`
        .client-account-page{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;background:var(--hp-color-background);color:var(--hp-color-text)}
        .client-account-page__header{position:relative;display:flex;align-items:center;gap:var(--hp-size-16);width:100%;min-height:var(--hp-size-72);padding:var(--hp-size-14) var(--hp-size-16);box-sizing:border-box;background:var(--hp-color-background)}
        .client-account-page__back{display:grid;place-items:center;flex:0 0 var(--hp-size-42);width:var(--hp-size-42);height:var(--hp-size-42);padding:0;border:0;border-radius:0;background:transparent;color:var(--hp-color-text);cursor:pointer}
        .client-account-page__back svg{display:block;width:16px;height:16px;fill:currentColor}
        .client-account-page__title{min-width:0;margin:0;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) clamp(20px,3vw,30px)/1.15 var(--hp-font-family);letter-spacing:-.025em}
      `}</style>
    </main>
  );
}
