import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DiscoveryPageShell, type SubcategoryCarouselItem } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from '../../../systems/homepage/discover/discovery-taxonomy';
import SharedImage from '../../../shared/components/SharedImage';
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
  { id: 'hair', title: 'Natural hair styling', provider: 'Amara Hair Studio', area: 'Randburg', category: 'Hair', kind: 'Service', image: findServiceImage('beauty-grooming', 'hair-styling-and-treatment'), alt: 'Hair styling and treatment' },
  { id: 'plumbing', title: 'Plumbing repairs', provider: 'Mandla Plumbing', area: 'Northcliff', category: 'Home services', kind: 'Provider', image: findServiceImage('home-property', 'plumbing'), alt: 'Plumbing service' },
  { id: 'cleaning', title: 'Home cleaning', provider: 'Lerato Cleaning Services', area: 'Randburg', category: 'Cleaning', kind: 'Service', image: findServiceImage('cleaning-hygiene', 'home-cleaning'), alt: 'Home cleaning service' },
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
  detail,
  value,
  options,
  onChange,
}: {
  title: string;
  detail: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <article className="simatu-my-profile__preference-card simatu-my-profile__preference-card--choice">
      <div className="simatu-my-profile__preference-copy">
        <h4>{title}</h4>
        <p>{detail}</p>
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
  detail,
  checked,
  onChange,
}: {
  title: string;
  detail: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <article className="simatu-my-profile__preference-card">
      <div className="simatu-my-profile__preference-copy">
        <h4>{title}</h4>
        <p>{detail}</p>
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
  const [savedItems, setSavedItems] = useState([...SAVED_ITEMS]);
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];
  const activeTitle = PROFILE_SECTIONS.find((item) => item.id === activeSection)?.title || 'Profile';

  const setChoice = (id: ChoiceId, value: string) => setChoices((current) => ({ ...current, [id]: value }));
  const togglePreference = (id: ToggleId) => setToggles((current) => ({ ...current, [id]: !current[id] }));
  const removeSavedItem = (id: string) => setSavedItems((current) => current.filter((item) => item.id !== id));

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
            <header><h2>Saved for later</h2><p>Your shortlist of services and providers.</p></header>
            {savedItems.length > 0 ? (
              <div className="simatu-my-profile__saved-grid">
                {savedItems.map((item) => (
                  <article className="simatu-my-profile__saved-tile" key={item.id}>
                    <div className="simatu-my-profile__saved-image">
                      <SharedImage src={item.image} alt={item.alt} loading="lazy" decoding="async" />
                      <span className="simatu-my-profile__saved-kind">{item.kind}</span>
                      <button className="simatu-my-profile__saved-remove" type="button" aria-label={`Remove ${item.title} from saved`} onClick={() => removeSavedItem(item.id)}>
                        <span aria-hidden="true">♥</span>
                      </button>
                      <div className="simatu-my-profile__saved-overlay">
                        <span>{item.category}</span>
                        <h3>{item.title}</h3>
                        <p>{item.provider} · {item.area}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="simatu-my-profile__saved-empty"><h3>Your saved space is clear</h3><p>Save a service or provider from the Moodboard to keep it here.</p></div>
            )}
          </section>
        )}

        {activeSection === 'preferences' && (
          <section className="simatu-my-profile__section" aria-label="Simatu preferences">
            <header><h2>Make Simatu work around you</h2></header>

            <section className="simatu-my-profile__preference-group" aria-labelledby="preference-group-discovery">
              <h3 id="preference-group-discovery">Finding the right service</h3>
              <div className="simatu-my-profile__preference-grid">
                <ChoiceCard title="How should I compare providers?" detail="Choose the balance Simatu should favour when presenting suitable services." value={choices.budgetApproach} options={CHOICES.budgetApproach} onChange={(value) => setChoice('budgetApproach', value)} />
                <ChoiceCard title="How far should I look?" detail="Your preferred area guides relevance; suitable willing providers farther away can still appear with travel context." value={choices.travelRange} options={CHOICES.travelRange} onChange={(value) => setChoice('travelRange', value)} />
                <ChoiceCard title="Appointment timing" detail="Tell Simatu how much flexibility you have when finding an available provider." value={choices.timingFlexibility} options={CHOICES.timingFlexibility} onChange={(value) => setChoice('timingFlexibility', value)} />
                <ToggleCard title="At my location" detail="Include providers who offer house calls." checked={toggles.atMyPlace} onChange={() => togglePreference('atMyPlace')} />
                <ToggleCard title="At the provider's location" detail="Include services at a provider's premises." checked={toggles.atProviderPlace} onChange={() => togglePreference('atProviderPlace')} />
                <ToggleCard title="Walk-in services" detail="Include providers who accept walk-in visits." checked={toggles.walkIn} onChange={() => togglePreference('walkIn')} />
              </div>
            </section>

            <section className="simatu-my-profile__preference-group" aria-labelledby="preference-group-matching">
              <h3 id="preference-group-matching">Provider matching</h3>
              <div className="simatu-my-profile__preference-grid">
                <ToggleCard title="Relevant experience" detail="Give more weight to experience related to the service I need." checked={toggles.relevantExperience} onChange={() => togglePreference('relevantExperience')} />
                <ToggleCard title="Availability first" detail="Give more weight to providers who can meet my timing." checked={toggles.availabilityFirst} onChange={() => togglePreference('availabilityFirst')} />
                <ToggleCard title="Include newer providers" detail="Keep suitable providers visible even when they have limited review history." checked={toggles.includeNewProviders} onChange={() => togglePreference('includeNewProviders')} />
              </div>
            </section>

            <section className="simatu-my-profile__preference-group" aria-labelledby="preference-group-booking">
              <h3 id="preference-group-booking">Quotes, bookings & updates</h3>
              <div className="simatu-my-profile__preference-grid">
                <ChoiceCard title="Counteroffer permission" detail="Simatu can help prepare a response. It never accepts an offer or exceeds an authorised limit." value={choices.counterofferAuthority} options={CHOICES.counterofferAuthority} onChange={(value) => setChoice('counterofferAuthority', value)} />
                <ToggleCard title="Provider messages" detail="Notify me when a provider responds to my enquiry or sends a message." checked={toggles.providerMessages} onChange={() => togglePreference('providerMessages')} />
                <ToggleCard title="Booking reminders" detail="Remind me about upcoming confirmed bookings." checked={toggles.bookingReminders} onChange={() => togglePreference('bookingReminders')} />
                <ToggleCard title="Offer updates" detail="Notify me when an invited provider submits or changes an offer." checked={toggles.offerUpdates} onChange={() => togglePreference('offerUpdates')} />
              </div>
            </section>
            <p className="simatu-my-profile__preference-note">Provider eligibility, clear pricing and booking conditions, and your approval of binding agreements are never overridden by these preferences.</p>
          </section>
        )}

        <p className="simatu-my-profile__sample-note">Fictional sample account for UI review. Preference changes are not saved.</p>
        <span className="simatu-my-profile__active-title" aria-live="polite">{activeTitle}</span>
      </div>
    </DiscoveryPageShell>
  );
}
