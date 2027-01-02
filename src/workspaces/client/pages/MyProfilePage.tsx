import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DiscoveryPageShell, type SubcategoryCarouselItem } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from '../../../systems/homepage/discover/discovery-taxonomy';
import SharedImage from '../../../shared/components/SharedImage';
import '../../../systems/homepage/discover/moodboard/components/MoodboardTile.css';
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

const findServiceImage = (categoryId: string, serviceId: string) =>
  DISCOVERY_SUBCATEGORIES[categoryId]?.find((service) => service.id === serviceId)?.image ||
  DISCOVERY_MARKETS.find((market) => market.id === categoryId)?.image || '';

const SAVED_ITEMS = [
  { id: 'hair', title: 'Natural hair styling', image: findServiceImage('beauty-grooming', 'hair-styling-and-treatment'), alt: 'Hair styling and treatment' },
  { id: 'plumbing', title: 'Plumbing repairs', image: findServiceImage('home-property', 'plumbing'), alt: 'Plumbing service' },
  { id: 'cleaning', title: 'Home cleaning', image: findServiceImage('cleaning-hygiene', 'home-cleaning'), alt: 'Home cleaning service' },
] as const;

type ChoiceId = 'budgetApproach' | 'travelRange' | 'timingFlexibility' | 'counterofferAuthority';
type ToggleId = 'atMyPlace' | 'atProviderPlace' | 'walkIn' | 'relevantExperience' | 'availabilityFirst' | 'includeNewProviders' | 'providerMessages' | 'bookingReminders' | 'offerUpdates';

const CHOICES: Record<ChoiceId, readonly { value: string; label: string }[]> = {
  budgetApproach: [
    { value: 'value', label: 'Best value' },
    { value: 'balanced', label: 'Balanced' },
    { value: 'flexible', label: 'Flexible' },
  ],
  travelRange: [
    { value: 'nearby', label: 'Nearby' },
    { value: 'wider', label: 'Wider area' },
    { value: 'open', label: 'Wherever suitable' },
  ],
  timingFlexibility: [
    { value: 'exact', label: 'My chosen time' },
    { value: 'sameDay', label: 'Same day' },
    { value: 'flexible', label: 'Flexible' },
  ],
  counterofferAuthority: [
    { value: 'approval', label: 'Ask me first' },
    { value: 'withinLimit', label: 'Within my limit' },
  ],
};

const TOGGLE_DEFAULTS: Record<ToggleId, boolean> = {
  atMyPlace: true,
  atProviderPlace: true,
  walkIn: false,
  relevantExperience: true,
  availabilityFirst: true,
  includeNewProviders: true,
  providerMessages: true,
  bookingReminders: true,
  offerUpdates: true,
};

function ChoiceCard({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <article className="simatu-my-profile__preference-card simatu-my-profile__preference-card--choice">
      <div className="simatu-my-profile__preference-copy">
        <h4>{title}</h4>
      </div>
      <div className="simatu-my-profile__choice-options" role="group" aria-label={title}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="simatu-my-profile__choice"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </article>
  );
}

function ToggleCard({
  title,
  checked,
  onChange,
}: {
  title: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <article className="simatu-my-profile__preference-card">
      <div className="simatu-my-profile__preference-copy">
        <h4>{title}</h4>
      </div>
      <button
        className="simatu-my-profile__toggle"
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={onChange}
      >
        <span />
      </button>
    </article>
  );
}

export default function MyProfilePage() {
  const location = useLocation();
  const { goBack } = usePageNavigation('/');
  const routeSection = location.pathname === '/saved' ? 'saved' : location.pathname === '/settings' ? 'preferences' : 'profile';
  const [activeSection, setActiveSection] = useState(routeSection);
  const [choices, setChoices] = useState<Record<ChoiceId, string>>({
    budgetApproach: 'balanced',
    travelRange: 'wider',
    timingFlexibility: 'flexible',
    counterofferAuthority: 'approval',
  });
  const [toggles, setToggles] = useState(TOGGLE_DEFAULTS);
  const [savedItems] = useState([...SAVED_ITEMS]);
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];
  const activeTitle = PROFILE_SECTIONS.find((item) => item.id === activeSection)?.title || 'Profile';

  const setChoice = (id: ChoiceId, value: string) => setChoices((current) => ({ ...current, [id]: value }));
  const togglePreference = (id: ToggleId) => setToggles((current) => ({ ...current, [id]: !current[id] }));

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
          <section className="simatu-my-profile__section" aria-label="Saved Moodboard tiles">
            <div className="simatu-my-profile__saved-grid">
              {savedItems.map((item) => (
                <div className="kinetic-moodboard__tile simatu-my-profile__saved-tile" key={item.id} role="img" aria-label={item.title}>
                  <SharedImage src={item.image} alt="" loading="lazy" decoding="async" />
                </div>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'preferences' && (
          <section className="simatu-my-profile__section" aria-label="Simatu preferences">
            <header><h2>Make Simatu work around you</h2></header>

            <section className="simatu-my-profile__preference-group" aria-labelledby="preference-group-discovery">
              <h3 id="preference-group-discovery">Finding the right service</h3>
              <div className="simatu-my-profile__preference-grid">
                <ChoiceCard title="How should I compare providers?" value={choices.budgetApproach} options={CHOICES.budgetApproach} onChange={(value) => setChoice('budgetApproach', value)} />
                <ChoiceCard title="How far should I look?" value={choices.travelRange} options={CHOICES.travelRange} onChange={(value) => setChoice('travelRange', value)} />
                <ChoiceCard title="Appointment timing" value={choices.timingFlexibility} options={CHOICES.timingFlexibility} onChange={(value) => setChoice('timingFlexibility', value)} />
                <ToggleCard title="At my location" checked={toggles.atMyPlace} onChange={() => togglePreference('atMyPlace')} />
                <ToggleCard title="At the provider's location" checked={toggles.atProviderPlace} onChange={() => togglePreference('atProviderPlace')} />
                <ToggleCard title="Walk-in services" checked={toggles.walkIn} onChange={() => togglePreference('walkIn')} />
              </div>
            </section>

            <section className="simatu-my-profile__preference-group" aria-labelledby="preference-group-matching">
              <h3 id="preference-group-matching">Provider matching</h3>
              <div className="simatu-my-profile__preference-grid">
                <ToggleCard title="Relevant experience" checked={toggles.relevantExperience} onChange={() => togglePreference('relevantExperience')} />
                <ToggleCard title="Availability first" checked={toggles.availabilityFirst} onChange={() => togglePreference('availabilityFirst')} />
                <ToggleCard title="Include newer providers" checked={toggles.includeNewProviders} onChange={() => togglePreference('includeNewProviders')} />
              </div>
            </section>

            <section className="simatu-my-profile__preference-group" aria-labelledby="preference-group-booking">
              <h3 id="preference-group-booking">Quotes, bookings & updates</h3>
              <div className="simatu-my-profile__preference-grid">
                <ChoiceCard title="Counteroffer permission" value={choices.counterofferAuthority} options={CHOICES.counterofferAuthority} onChange={(value) => setChoice('counterofferAuthority', value)} />
                <ToggleCard title="Provider messages" checked={toggles.providerMessages} onChange={() => togglePreference('providerMessages')} />
                <ToggleCard title="Booking reminders" checked={toggles.bookingReminders} onChange={() => togglePreference('bookingReminders')} />
                <ToggleCard title="Offer updates" checked={toggles.offerUpdates} onChange={() => togglePreference('offerUpdates')} />
              </div>
            </section>
          </section>
        )}
        <span className="simatu-my-profile__active-title" aria-live="polite">{activeTitle}</span>
      </div>
    </DiscoveryPageShell>
  );
}
