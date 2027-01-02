import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DiscoveryPageShell, type SubcategoryCarouselItem } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './MyProfilePage.css';

const CLIENT = {
  name: 'Naledi Khumalo',
  initials: 'NK',
  email: 'naledi.khumalo@example.com',
  phone: '+27 82 555 0148',
  area: 'Randburg, Johannesburg',
} as const;

const PROFILE_SECTIONS: readonly SubcategoryCarouselItem[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'saved', title: 'Saved' },
  { id: 'preferences', title: 'Preferences' },
  { id: 'account', title: 'Account' },
];

const SAVED_ITEMS = [
  { id: 'hair', title: 'Natural hair styling', provider: 'Amara Hair Studio', area: 'Randburg', category: 'Hair' },
  { id: 'plumbing', title: 'Plumbing repairs', provider: 'Mandla Plumbing', area: 'Northcliff', category: 'Home services' },
  { id: 'cleaning', title: 'Home cleaning', provider: 'Lerato Cleaning Services', area: 'Randburg', category: 'Cleaning' },
] as const;

export default function MyProfilePage() {
  const location = useLocation();
  const { goBack } = usePageNavigation('/');
  const routeSection = location.pathname === '/saved' ? 'saved' : location.pathname === '/settings' ? 'preferences' : 'overview';
  const [activeSection, setActiveSection] = useState(routeSection);
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];
  const activeTitle = PROFILE_SECTIONS.find((item) => item.id === activeSection)?.title || 'Overview';

  return (
    <DiscoveryPageShell
      title={CLIENT.name}
      heroImage={hero.image}
      heroAlt={hero.alt}
      onBack={goBack}
      backLabel="Back to previous page"
      showSubcategoryCarousel
      subcategories={PROFILE_SECTIONS}
      subcategoryLabel="Account"
      selectedSubcategoryId={activeSection}
      onSubcategorySelect={setActiveSection}
    >
      <div className="simatu-my-profile">
        {activeSection === 'overview' && (
          <>
            <header className="simatu-my-profile__welcome">
              <div className="simatu-my-profile__avatar" aria-hidden="true">{CLIENT.initials}</div>
              <div>
                <h2>{CLIENT.name}</h2>
                <p>{CLIENT.area}</p>
              </div>
            </header>
            <section className="simatu-my-profile__summary" aria-label="Account summary">
              <article><span>Email</span><strong>{CLIENT.email}</strong></article>
              <article><span>Mobile</span><strong>{CLIENT.phone}</strong></article>
            </section>
            <p className="simatu-my-profile__note">Manage your saved services, preferences and account details in one place.</p>
          </>
        )}

        {activeSection === 'saved' && (
          <section className="simatu-my-profile__section" aria-label="Saved services and providers">
            <header><h2>Saved for later</h2><p>Providers and services you want to come back to.</p></header>
            <div className="simatu-my-profile__saved-list">
              {SAVED_ITEMS.map((item) => (
                <article className="simatu-my-profile__saved-item" key={item.id}>
                  <div><span>{item.category}</span><h3>{item.title}</h3><p>{item.provider} · {item.area}</p></div>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'preferences' && (
          <section className="simatu-my-profile__section" aria-label="Preferences">
            <header><h2>Your preferences</h2><p>Set how Simatu communicates and helps you manage services.</p></header>
            <div className="simatu-my-profile__settings-list">
              <article><div><h3>Language</h3><p>Language used across Simatu.</p></div><strong>English</strong></article>
              <article><div><h3>Booking updates</h3><p>Appointment confirmations and changes.</p></div><strong>On</strong></article>
              <article><div><h3>Provider messages</h3><p>Updates from providers you contact.</p></div><strong>On</strong></article>
              <article><div><h3>Recommendations</h3><p>Relevant service suggestions.</p></div><strong>On</strong></article>
            </div>
          </section>
        )}

        {activeSection === 'account' && (
          <section className="simatu-my-profile__section" aria-label="Account settings">
            <header><h2>Account details</h2><p>Essential information used to manage your Simatu account and bookings.</p></header>
            <div className="simatu-my-profile__settings-list">
              <article><div><h3>Name</h3></div><strong>{CLIENT.name}</strong></article>
              <article><div><h3>Email address</h3></div><strong>{CLIENT.email}</strong></article>
              <article><div><h3>Mobile number</h3></div><strong>{CLIENT.phone}</strong></article>
              <article><div><h3>Area</h3></div><strong>{CLIENT.area}</strong></article>
            </div>
            <p className="simatu-my-profile__note">Your full service address should be shared with a provider only when needed for a booking.</p>
          </section>
        )}

        <p className="simatu-my-profile__sample-note">Fictional sample account for UI review. No real client information is used.</p>
        <span className="simatu-my-profile__active-title" aria-live="polite">{activeTitle}</span>
      </div>
    </DiscoveryPageShell>
  );
}
