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
    <main className="min-h-screen bg-[#181715] px-4 py-6 text-[#f1eee8] sm:px-7 sm:py-9">
      <div className="mx-auto w-full max-w-3xl">
        <button type="button" className="inline-flex items-center gap-2 py-2 text-sm text-[#b8b2a8] hover:text-white" onClick={() => navigate('/')}>
          <FaArrowLeft aria-hidden="true" /> Back to Moodboard
        </button>
        <header className="mb-7 mt-7 flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#292722] text-[#f1eee8]">{icon}</span>
          <span className="grid min-w-0 gap-1">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
            <p className="text-sm leading-relaxed text-[#aaa49a]">{description}</p>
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
              <Link key={item.id || item.title || index} to="/" className="flex min-w-0 items-center gap-3 rounded-2xl border border-[#302e29] bg-[#211f1b] p-3 transition-colors hover:bg-[#292722]">
                {item.image ? <img src={item.image} alt={item.alt || ''} className="h-14 w-14 shrink-0 rounded-xl object-cover" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[#302e29]"><FaBookmark /></span>}
                <span className="grid min-w-0 gap-1">
                  <strong className="truncate text-sm">{item.title || 'Saved service'}</strong>
                  <span className="truncate text-xs text-[#aaa49a]">{item.category || 'Service'}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <section className="rounded-2xl border border-dashed border-[#393630] px-5 py-12 text-center">
            <FaBookmark className="mx-auto mb-3 text-xl text-[#918b81]" aria-hidden="true" />
            <h2 className="text-sm font-semibold">No saved services yet</h2>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-[#aaa49a]">Save services while exploring and they’ll be collected here for easy access.</p>
            <Link to="/" className="mt-5 inline-flex rounded-full bg-[#eee9df] px-5 py-2.5 text-xs font-semibold text-[#181715]">Explore services</Link>
          </section>
        )}
      </PageFrame>
    );
  }

  if (pathname === '/profile') {
    return (
      <PageFrame title={copy.title} description={copy.description} icon={<FaUser aria-hidden="true" />}>
        <section className="rounded-2xl border border-[#302e29] bg-[#211f1b] p-4 sm:p-5">
          {accountLoading ? <p className="text-sm text-[#aaa49a]" role="status">Loading your account…</p> : account ? (
            <div className="grid gap-4">
              {account.name && <div><p className="text-[10px] uppercase tracking-wider text-[#918b81]">Name</p><p className="mt-1 text-sm font-medium">{account.name}</p></div>}
              <div><p className="text-[10px] uppercase tracking-wider text-[#918b81]">Email address</p><p className="mt-1 break-all text-sm font-medium">{account.email || 'Not available'}</p></div>
              <p className="border-t border-[#393630] pt-3 text-xs leading-relaxed text-[#aaa49a]">Profile editing and additional account details will be available here as the account experience is completed.</p>
            </div>
          ) : (
            <div className="py-5 text-center">
              <p className="text-sm font-medium">Your profile will appear here</p>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-[#aaa49a]">Sign-in and profile setup need to be connected before account details can be shown.</p>
            </div>
          )}
        </section>
        <nav className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Account pages">
          <Link to="/settings" className="rounded-xl border border-[#302e29] bg-[#211f1b] p-4 text-sm">Settings <span className="mt-1 block text-xs text-[#aaa49a]">Preferences and controls</span></Link>
          <Link to="/help" className="rounded-xl border border-[#302e29] bg-[#211f1b] p-4 text-sm">Help &amp; Support <span className="mt-1 block text-xs text-[#aaa49a]">Get help using Simatu</span></Link>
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
            <section key={title} className="rounded-2xl border border-[#302e29] bg-[#211f1b] p-4">
              <h2 className="text-sm font-semibold">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#aaa49a]">{detail}</p>
              <p className="mt-3 text-[10px] text-[#918b81]">Controls will be added here as the related settings become available.</p>
            </section>
          ))}
        </div>
      </PageFrame>
    );
  }

  if (pathname === '/help') {
    return (
      <PageFrame title={copy.title} description={copy.description} icon={<FaQuestionCircle aria-hidden="true" />}>
        <section className="rounded-2xl border border-[#302e29] bg-[#211f1b] p-5">
          <h2 className="text-sm font-semibold">How can we help?</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#aaa49a]">Help articles and guided support will be available here. For now, you can return to Explore to find a service or use Provider Chats to contact a provider you’re already speaking with.</p>
          <Link to="/" className="mt-5 inline-flex rounded-full bg-[#eee9df] px-5 py-2.5 text-xs font-semibold text-[#181715]">Back to Explore</Link>
        </section>
      </PageFrame>
    );
  }

  return (
    <PageFrame title={copy.title} description={copy.description} icon={<FaEnvelope aria-hidden="true" />}>
      <section className="rounded-2xl border border-[#302e29] bg-[#211f1b] p-5">
        <h2 className="text-sm font-semibold">Contact Simatu</h2>
        <p className="mt-2 text-xs leading-relaxed text-[#aaa49a]">Our support contact channel is being set up. Help and contact options will appear here when they’re ready.</p>
      </section>
    </PageFrame>
  );
}
