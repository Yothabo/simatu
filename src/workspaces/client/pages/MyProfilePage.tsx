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
  { id: 'profile', title: 'Profile' },
  { id: 'preferences', title: 'Preferences' },
  { id: 'saved', title: 'Saved' },
];

const SAVED_ITEMS = [
  { id: 'hair', title: 'Natural hair styling', provider: 'Amara Hair Studio', area: 'Randburg', category: 'Hair' },
  { id: 'plumbing', title: 'Plumbing repairs', provider: 'Mandla Plumbing', area: 'Northcliff', category: 'Home services' },
  { id: 'cleaning', title: 'Home cleaning', provider: 'Lerato Cleaning Services', area: 'Randburg', category: 'Cleaning' },
] as const;

const PREFERENCE_GROUPS = [
  {
    id: 'value',
    title: 'Budget & value',
    items: [
      { id: 'withinBudget', title: 'Prioritise my budget', detail: 'Give more visibility to suitable providers within my preferred spending range.', enabled: true },
      { id: 'showIndicativePrices', title: 'Show indicative prices', detail: 'Make available price information easy to compare before I contact a provider.', enabled: true },
      { id: 'valueAlternatives', title: 'Find better-value alternatives', detail: 'Include suitable alternatives that may offer better value, not just the lowest price.', enabled: true },
    ],
  },
  {
    id: 'location',
    title: 'Location & convenience',
    items: [
      { id: 'outsidePreferredArea', title: 'Include providers beyond my preferred area', detail: 'Show providers who can reasonably travel to me, with distance and travel costs made clear.', enabled: true },
      { id: 'shortNotice', title: 'Show short-notice availability', detail: 'Include providers who can take a request at short notice.', enabled: false },
      { id: 'flexibleTimes', title: 'Include flexible appointment times', detail: 'Consider nearby time slots when my preferred time is unavailable.', enabled: true },
    ],
  },
  {
    id: 'matching',
    title: 'Provider matching',
    items: [
      { id: 'newProviders', title: 'Include newer providers', detail: 'Do not hide suitable providers just because they have limited review history.', enabled: true },
      { id: 'experience', title: 'Prioritise relevant experience', detail: 'Give more weight to experience that matches the service I need.', enabled: true },
      { id: 'availability', title: 'Prioritise availability', detail: 'Give more weight to providers who can meet my requested timing.', enabled: true },
    ],
  },
  {
    id: 'updates',
    title: 'Updates & offers',
    items: [
      { id: 'providerMessages', title: 'Provider message alerts', detail: 'Notify me when a provider I contacted sends a message.', enabled: true },
      { id: 'bookingReminders', title: 'Booking reminders', detail: 'Remind me about upcoming confirmed bookings.', enabled: true },
      { id: 'providerDiscounts', title: 'Highlight provider discounts', detail: 'Let me know when a suitable provider has a genuine discount available.', enabled: false },
    ],
  },
] as const;

type PreferenceId = (typeof PREFERENCE_GROUPS)[number]['items'][number]['id'];

export default function MyProfilePage() {
  const location = useLocation();
  const { goBack } = usePageNavigation('/');
  const routeSection = location.pathname === '/saved' ? 'saved' : location.pathname === '/settings' ? 'preferences' : 'profile';
  const [activeSection, setActiveSection] = useState(routeSection);
  const [preferences, setPreferences] = useState<Record<PreferenceId, boolean>>(() =>
    Object.fromEntries(PREFERENCE_GROUPS.flatMap((group) => group.items.map((item) => [item.id, item.enabled]))) as Record<PreferenceId, boolean>,
  );
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];
  const activeTitle = PROFILE_SECTIONS.find((item) => item.id === activeSection)?.title || 'Profile';

  const togglePreference = (id: PreferenceId) => {
    setPreferences((current) => ({ ...current, [id]: !current[id] }));
  };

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
        {activeSection === 'profile' && (
          <section className="simatu-my-profile__section" aria-label="Client profile">
            <div className="simatu-my-profile__identity">
              <div className="simatu-my-profile__avatar" aria-hidden="true">{CLIENT.initials}</div>
              <strong>{CLIENT.name}</strong>
            </div>
            <div className="simatu-my-profile__profile-details">
              <article><span>Email</span><strong>{CLIENT.email}</strong></article>
              <article><span>Mobile</span><strong>{CLIENT.phone}</strong></article>
              <article><span>Preferred area</span><strong>{CLIENT.area}</strong></article>
            </div>
          </section>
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
          <section className="simatu-my-profile__section" aria-label="Simatu preferences">
            <header><h2>Shape your Simatu experience</h2></header>
            {PREFERENCE_GROUPS.map((group) => (
              <section className="simatu-my-profile__preference-group" key={group.id} aria-labelledby={`preference-group-${group.id}`}>
                <h3 id={`preference-group-${group.id}`}>{group.title}</h3>
                <div className="simatu-my-profile__preference-grid">
                  {group.items.map((item) => (
                    <article className="simatu-my-profile__preference-card" key={item.id}>
                      <div className="simatu-my-profile__preference-copy">
                        <h4>{item.title}</h4>
                        <p>{item.detail}</p>
                      </div>
                      <button
                        className="simatu-my-profile__toggle"
                        type="button"
                        role="switch"
                        aria-checked={preferences[item.id]}
                        aria-label={item.title}
                        onClick={() => togglePreference(item.id)}
                      >
                        <span />
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            ))}
            <p className="simatu-my-profile__preference-note">Essential booking confirmations and important changes are always delivered.</p>
          </section>
        )}

        <p className="simatu-my-profile__sample-note">Fictional sample account for UI review. Preference changes are not saved.</p>
        <span className="simatu-my-profile__active-title" aria-live="polite">{activeTitle}</span>
      </div>
    </DiscoveryPageShell>
  );
}
