import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaArrowLeft, FaBookmark, FaCog, FaEnvelope, FaQuestionCircle, FaUser } from 'react-icons/fa';
import { clientSupabase } from '../../../utils/client-supabase';

type SavedService = { id?: string; title?: string; category?: string; image?: string; alt?: string };

const PAGE_COPY: Record<string, { title: string; description: string }> = {
  '/saved': { title: 'Saved Services', description: 'Services you save will be kept here so you can find them again.' },
  '/profile': { title: 'My Profile', description: 'Your personal details and account information.' },
  '/settings': { title: 'Settings', description: 'Manage your Simatu preferences and account controls.' },
  '/help': { title: 'Help & Support', description: 'Find help with using Simatu.' },
  '/contact': { title: 'Contact Simatu', description: 'Get in touch with the Simatu team.' },
};

function readSavedServices(): SavedService[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem('simatu-saved-discoveries') || '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item === 'object') : [];
  } catch {
    return [];
  }
}

function PageFrame({ title, description, icon, children }: { title: string; description: string; icon: React.ReactNode; children: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen overflow-y-auto bg-[var(--hp-color-background)] px-4 py-6 text-[var(--hp-color-text)] sm:px-7 sm:py-8">
      <div className="mx-auto w-full max-w-[1440px]">
        <button type="button" className="grid h-[42px] w-[42px] place-items-center rounded-full border border-[var(--hp-color-border-strong)] bg-transparent text-[var(--hp-color-text)] transition-colors hover:bg-[var(--hp-color-text)] hover:text-[var(--hp-color-background)]" aria-label="Back to Moodboard" onClick={() => navigate('/')}>
          <FaArrowLeft aria-hidden="true" />
        </button>
        <header className="mb-7 mt-6 flex items-center gap-3">
          <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full border border-[var(--hp-color-border-strong)] bg-transparent text-[var(--hp-color-text)]">{icon}</span>
          <span className="grid min-w-0 gap-1">
            <h1 className="text-[clamp(22px,3vw,34px)] font-semibold leading-[1.15] tracking-tight">{title}</h1>
            <p className="text-xs leading-relaxed text-[var(--hp-color-text-muted)]">{description}</p>
          </span>
        </header>
        {children}
      </div>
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
      <PageFrame title={copy.title} description={copy.description} icon={<FaBookmark aria-hidden="true" />}>
        {savedServices.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {savedServices.map((item, index) => (
              <Link key={item.id || item.title || index} to="/" className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--hp-color-border)] bg-transparent p-3 transition-colors hover:border-[var(--hp-color-border-strong)]">
                {item.image ? <img src={item.image} alt={item.alt || ''} className="h-14 w-14 shrink-0 rounded-lg object-cover" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg border border-[var(--hp-color-border)] bg-transparent"><FaBookmark /></span>}
                <span className="grid min-w-0 gap-1">
                  <strong className="truncate text-sm">{item.title || 'Saved service'}</strong>
                  <span className="truncate text-xs text-[var(--hp-color-text-muted)]">{item.category || 'Service'}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <section className="rounded-xl border border-dashed border-[var(--hp-color-border-strong)] bg-transparent px-5 py-12 text-center">
            <FaBookmark className="mx-auto mb-3 text-xl text-[var(--hp-color-text-muted)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--hp-color-text)]">No saved services yet</h2>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-[var(--hp-color-text-muted)]">Save services while exploring and they’ll be collected here for easy access.</p>
            <Link to="/" className="mt-5 inline-flex rounded-full border border-[var(--hp-color-border-strong)] bg-[var(--hp-color-text)] px-5 py-2.5 text-xs font-semibold text-[var(--hp-color-background)]">Explore services</Link>
          </section>
        )}
      </PageFrame>
    );
  }

  if (pathname === '/profile') {
    return (
      <PageFrame title={copy.title} description={copy.description} icon={<FaUser aria-hidden="true" />}>
        <section className="rounded-xl border border-[var(--hp-color-border)] bg-transparent p-4 sm:p-5">
          {accountLoading ? <p className="text-sm text-[var(--hp-color-text-muted)]" role="status">Loading your account…</p> : account ? (
            <div className="grid gap-4">
              {account.name && <div><p className="text-[10px] uppercase tracking-wider text-[var(--hp-color-text-muted)]">Name</p><p className="mt-1 text-sm font-medium text-[var(--hp-color-text)]">{account.name}</p></div>}
              <div><p className="text-[10px] uppercase tracking-wider text-[var(--hp-color-text-muted)]">Email address</p><p className="mt-1 break-all text-sm font-medium text-[var(--hp-color-text)]">{account.email || 'Not available'}</p></div>
              <p className="border-t border-[var(--hp-color-border)] pt-3 text-xs leading-relaxed text-[var(--hp-color-text-muted)]">Profile editing and additional account details will be available here as the account experience is completed.</p>
            </div>
          ) : (
            <div className="py-5 text-center">
              <p className="text-sm font-medium">Your profile will appear here</p>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-[var(--hp-color-text-muted)]">Sign-in and profile setup need to be connected before account details can be shown.</p>
            </div>
          )}
        </section>
        <nav className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Account pages">
          <Link to="/settings" className="rounded-xl border border-[var(--hp-color-border)] bg-transparent p-4 text-sm transition-colors hover:border-[var(--hp-color-border-strong)]">Settings <span className="mt-1 block text-xs text-[var(--hp-color-text-muted)]">Preferences and controls</span></Link>
          <Link to="/help" className="rounded-xl border border-[var(--hp-color-border)] bg-transparent p-4 text-sm transition-colors hover:border-[var(--hp-color-border-strong)]">Help &amp; Support <span className="mt-1 block text-xs text-[var(--hp-color-text-muted)]">Get help using Simatu</span></Link>
        </nav>
      </PageFrame>
    );
  }

  if (pathname === '/settings') {
    return (
      <PageFrame title={copy.title} description={copy.description} icon={<FaCog aria-hidden="true" />}>
        <div className="grid gap-3">
          {[
            ['Account', 'Profile details and sign-in options.'],
            ['Privacy', 'Your personal information and sharing controls.'],
            ['Notifications', 'Updates about bookings, messages and service requests.'],
            ['Appearance', 'Display and accessibility preferences.'],
          ].map(([title, detail]) => (
            <section key={title} className="rounded-xl border border-[var(--hp-color-border)] bg-transparent p-4">
              <h2 className="text-sm font-semibold">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--hp-color-text-muted)]">{detail}</p>
              <p className="mt-3 text-[10px] text-[var(--hp-color-text-muted)]">Controls will be added here as the related settings become available.</p>
            </section>
          ))}
        </div>
      </PageFrame>
    );
  }

  if (pathname === '/help') {
    return (
      <PageFrame title={copy.title} description={copy.description} icon={<FaQuestionCircle aria-hidden="true" />}>
        <section className="rounded-xl border border-[var(--hp-color-border)] bg-transparent p-5">
          <h2 className="text-sm font-semibold">How can we help?</h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--hp-color-text-muted)]">Help articles and guided support will be available here. For now, you can return to Explore to find a service or use Provider Chats to contact a provider you’re already speaking with.</p>
          <Link to="/" className="mt-5 inline-flex rounded-full border border-[var(--hp-color-border-strong)] bg-[var(--hp-color-text)] px-5 py-2.5 text-xs font-semibold text-[var(--hp-color-background)]">Back to Explore</Link>
        </section>
      </PageFrame>
    );
  }

  return (
    <PageFrame title={copy.title} description={copy.description} icon={<FaEnvelope aria-hidden="true" />}>
      <section className="rounded-xl border border-[var(--hp-color-border)] bg-transparent p-5">
        <h2 className="text-sm font-semibold">Contact Simatu</h2>
        <p className="mt-2 text-xs leading-relaxed text-[var(--hp-color-text-muted)]">Our support contact channel is being set up. Help and contact options will appear here when they’re ready.</p>
      </section>
    </PageFrame>
  );
}
