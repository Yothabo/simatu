import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaArrowLeft } from 'react-icons/fa';
import SharedImage from '../../../shared/components/SharedImage';
import { DISCOVERY_MARKETS } from '../discover/discovery-taxonomy';
import { clientSupabase } from '../../../utils/client-supabase';

type SavedService = { id?: string; title?: string; category?: string; image?: string; alt?: string };

const PAGE_COPY: Record<string, { title: string }> = {
  '/saved': { title: 'Saved Services' },
  '/profile': { title: 'My Profile' },
  '/settings': { title: 'Settings' },
  '/help': { title: 'Help & Support' },
  '/contact': { title: 'Contact Simatu' },
};

const PAGE_BACKGROUND = DISCOVERY_MARKETS.find((market) => market.id === 'technology-digital') || DISCOVERY_MARKETS[0];

function readSavedServices(): SavedService[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem('simatu-saved-discoveries') || '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item === 'object') : [];
  } catch {
    return [];
  }
}

function PageFrame({ title, children }: { title: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <main className="client-account-page">
      <section className="client-account-page__hero" aria-label={title}>
        <SharedImage src={PAGE_BACKGROUND.image} jxlSrc={PAGE_BACKGROUND.imageJxl} alt="" loading="eager" decoding="async" />
        
        <button type="button" className="client-account-page__back" aria-label="Back to Moodboard" onClick={() => navigate('/')}>
          <FaArrowLeft aria-hidden="true" />
        </button>
        <h1 className="client-account-page__title">{title}</h1>
      </section>
      <section className="client-account-page__content" aria-label={title + ' content'}>
        {children}
      </section>
      <style>{`
        .client-account-page{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;background:var(--hp-color-background);color:var(--hp-color-text)}
        .client-account-page__hero{position:relative;flex:0 0 30svh;width:100%;height:30svh;min-height:0;overflow:hidden;background:var(--hp-color-background)}
        .client-account-page__hero>img{display:block;width:100%;height:100%;object-fit:cover}
        .client-account-page__hero:after{content:"";position:absolute;z-index:1;left:0;right:0;bottom:0;height:38%;pointer-events:none;background:linear-gradient(to top,var(--hp-color-background) 0%,color-mix(in srgb,var(--hp-color-background) 78%,transparent) 34%,transparent 100%)}
        .client-account-page__back{position:absolute;z-index:2;top:var(--hp-size-16);left:var(--hp-size-16);display:grid;place-items:center;width:var(--hp-size-42);height:var(--hp-size-42);padding:0;border:1px solid rgba(255,255,255,.7);border-radius:50%;background:transparent;color:#fff;cursor:pointer}
        .client-account-page__title{position:absolute;z-index:2;right:var(--hp-size-20);bottom:var(--hp-size-22);left:var(--hp-size-20);margin:0;color:#fff;font:var(--hp-font-weight-semibold) clamp(24px,4vw,48px)/1.08 var(--hp-font-family);letter-spacing:-.025em}
        .client-account-page__content{display:flex;flex:1 1 0%;flex-direction:column;gap:var(--hp-size-18);width:100%;min-height:0;padding:var(--hp-size-18) var(--hp-size-20) max(var(--hp-size-20),env(safe-area-inset-bottom));box-sizing:border-box;overflow-y:auto;background:var(--hp-color-background);color:var(--hp-color-text)}
        .client-account-page__row{display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-16);min-height:var(--hp-size-42);padding:var(--hp-size-12) 0;border-bottom:1px solid var(--hp-color-border);color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1.4 var(--hp-font-family);text-decoration:none}
        .client-account-page__muted{margin:0;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.5 var(--hp-font-family)}
        .client-account-page__saved{display:flex;align-items:center;gap:var(--hp-size-12);min-width:0;padding:var(--hp-size-8) 0;border-bottom:1px solid var(--hp-color-border);color:var(--hp-color-text);text-decoration:none}
        .client-account-page__saved img{width:var(--hp-size-52);height:var(--hp-size-52);flex:0 0 var(--hp-size-52);border-radius:var(--hp-size-6);object-fit:cover}
        .client-account-page__saved-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1.4 var(--hp-font-family)}
        .client-account-page__saved-category{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.4 var(--hp-font-family)}
        @media(max-width:640px){.client-account-page__hero{flex-basis:30svh;height:30svh}.client-account-page__content{gap:var(--hp-size-12);padding:var(--hp-size-14) var(--hp-size-12) max(var(--hp-size-14),env(safe-area-inset-bottom))}.client-account-page__title{left:var(--hp-size-16);right:var(--hp-size-16);bottom:max(var(--hp-size-14),env(safe-area-inset-bottom))}}
      `}</style>
    </main>
  );
}

export default function ClientAccountPages() {
  const { pathname } = useLocation();
  const copy = PAGE_COPY[pathname] || PAGE_COPY['/profile'];
  const savedServices = useMemo(() => pathname === '/saved' ? readSavedServices() : [], [pathname]);
  const [account, setAccount] = useState<{ email: string; name: string } | null>(null);
  const [accountLoading, setAccountLoading] = useState(pathname === '/profile');

  useEffect(() => {
    if (pathname !== '/profile' || !clientSupabase) {
      setAccountLoading(false);
      return;
    }
    let active = true;
    clientSupabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user;
      setAccount(user ? {
        email: user.email || '',
        name: String(user.user_metadata?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || ''),
      } : null);
      setAccountLoading(false);
    }).catch(() => { if (active) setAccountLoading(false); });
    const { data: { subscription } } = clientSupabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setAccount(user ? {
        email: user.email || '',
        name: String(user.user_metadata?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || ''),
      } : null);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [pathname]);

  if (pathname === '/saved') {
    return (
      <PageFrame title={copy.title}>
        {savedServices.length ? savedServices.map((item, index) => (
          <Link key={item.id || item.title || index} to="/" className="client-account-page__saved">
            {item.image ? <img src={item.image} alt={item.alt || ''} /> : null}
            <span className="min-w-0">
              <span className="client-account-page__saved-title">{item.title || 'Saved service'}</span>
              <span className="client-account-page__saved-category">{item.category || 'Service'}</span>
            </span>
          </Link>
        )) : <p className="client-account-page__muted">Your saved services will appear here.</p>}
      </PageFrame>
    );
  }

  if (pathname === '/profile') {
    return (
      <PageFrame title={copy.title}>
        {accountLoading ? <p className="client-account-page__muted">Loading your account…</p> : account ? (
          <>
            {account.name ? <div className="client-account-page__row"><span>Name</span><span>{account.name}</span></div> : null}
            <div className="client-account-page__row"><span>Email</span><span>{account.email || 'Not available'}</span></div>
          </>
        ) : <p className="client-account-page__muted">Your profile details will appear here.</p>}
        <Link to="/settings" className="client-account-page__row">Settings <span aria-hidden="true">→</span></Link>
      </PageFrame>
    );
  }

  if (pathname === '/settings') {
    return (
      <PageFrame title={copy.title}>
        {['Account', 'Privacy', 'Notifications', 'Appearance'].map((item) => (
          <div key={item} className="client-account-page__row">{item}<span aria-hidden="true">→</span></div>
        ))}
      </PageFrame>
    );
  }

  if (pathname === '/help') {
    return (
      <PageFrame title={copy.title}>
        <p className="client-account-page__muted">Help with using Simatu will appear here.</p>
      </PageFrame>
    );
  }

  return (
    <PageFrame title={copy.title}>
      <p className="client-account-page__muted">Contact options will appear here.</p>
    </PageFrame>
  );
}
