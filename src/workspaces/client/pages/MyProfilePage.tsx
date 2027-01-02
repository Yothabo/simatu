import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DiscoveryPageShell, type SubcategoryCarouselItem } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import KineticMoodboard from '../../../systems/homepage/discover/moodboard/KineticMoodboard';
import './MyProfilePage.css';

const CLIENT = {
  name: 'Naledi Khumalo',
  email: 'naledi.khumalo@example.com',
  phone: '+27 82 555 0148',
} as const;

const PROFILE_SECTIONS: readonly SubcategoryCarouselItem[] = [
  { id: 'profile', title: 'Profile' },
  { id: 'preferences', title: 'Preferences' },
  { id: 'saved', title: 'Saved' },
];


type ChoiceId = 'budgetApproach' | 'travelRange' | 'timingFlexibility' | 'counterofferAuthority';
type ToggleId = 'relevantExperience' | 'availabilityFirst' | 'includeNewProviders' | 'providerMessages' | 'bookingReminders' | 'offerUpdates';

const CHOICES: Record<ChoiceId, readonly { value: string; label: string }[]> = {
  budgetApproach: [
    { value: 'value', label: 'Best value' },
    { value: 'balanced', label: 'Balanced' },
    { value: 'flexible', label: 'Flexible' },
  ],
  travelRange: [
    { value: '5', label: 'Up to 5 km' },
    { value: '10', label: 'Up to 10 km' },
    { value: '20', label: 'Up to 20 km' },
    { value: '30', label: 'Up to 30 km' },
    { value: '50', label: 'Up to 50 km' },
    { value: '100', label: 'Up to 100 km' },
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
  const navigate = useNavigate();
  const { goBack } = usePageNavigation('/');
  const routeSection = location.pathname === '/saved' ? 'saved' : location.pathname === '/settings' ? 'preferences' : 'profile';
  const [activeSection, setActiveSection] = useState(routeSection);
  useEffect(() => {
    setActiveSection(routeSection);
  }, [routeSection]);
  const [choices, setChoices] = useState<Record<ChoiceId, string>>({
    budgetApproach: 'balanced',
    travelRange: '20',
    timingFlexibility: 'flexible',
    counterofferAuthority: 'approval',
  });
  const [toggles, setToggles] = useState(TOGGLE_DEFAULTS);
  const [mobileNumber, setMobileNumber] = useState(CLIENT.phone);
  const [mobileDraft, setMobileDraft] = useState(CLIENT.phone);
  const [editingMobile, setEditingMobile] = useState(false);
  const [mobileError, setMobileError] = useState('');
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
            <div className="simatu-my-profile__profile-details">
              <article><span>Email</span><strong>{CLIENT.email}</strong></article>
              <article className="simatu-my-profile__profile-detail">
                <span>Mobile</span>
                {!editingMobile ? (
                  <>
                    <strong>{mobileNumber}</strong>
                    <button
                      className="simatu-my-profile__edit-action"
                      type="button"
                      onClick={() => {
                        setMobileDraft(mobileNumber);
                        setMobileError('');
                        setEditingMobile(true);
                      }}
                    >
                      Edit mobile number
                    </button>
                  </>
                ) : (
                  <form
                    className="simatu-my-profile__mobile-editor"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const normalized = mobileDraft.trim();
                      if (!/^\\+?[0-9][0-9\\s()-]{7,17}$/.test(normalized)) {
                        setMobileError('Enter a valid mobile number.');
                        return;
                      }
                      setMobileNumber(normalized);
                      setEditingMobile(false);
                      setMobileError('');
                    }}
                  >
                    <label htmlFor="simatu-mobile-number">Mobile number</label>
                    <input
                      id="simatu-mobile-number"
                      type="tel"
                      autoComplete="tel"
                      value={mobileDraft}
                      onChange={(event) => setMobileDraft(event.target.value)}
                      aria-invalid={Boolean(mobileError)}
                      aria-describedby={mobileError ? 'simatu-mobile-error' : 'simatu-mobile-verification-note'}
                    />
                    {mobileError && <span className="simatu-my-profile__field-error" id="simatu-mobile-error" role="alert">{mobileError}</span>}
                    <span className="simatu-my-profile__field-note" id="simatu-mobile-verification-note">A real account change must be verified before the new number is used.</span>
                    <div className="simatu-my-profile__mobile-actions">
                      <button className="simatu-my-profile__edit-action" type="submit">Save number</button>
                      <button
                        className="simatu-my-profile__edit-action"
                        type="button"
                        onClick={() => {
                          setMobileDraft(mobileNumber);
                          setMobileError('');
                          setEditingMobile(false);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </article>
            </div>
          </section>
        )}

        {activeSection === 'saved' && (
          <section className="simatu-my-profile__saved-board" aria-label="Saved Moodboard">
            <KineticMoodboard savedOnly interactive colorReveal onSavedCategorySelect={(item) => navigate('/', { state: { simatuOpenDiscoveryId: item.id, simatuReturnToSaved: true } })} />
          </section>
        )}

        {activeSection === 'preferences' && (
          <section className="simatu-my-profile__section" aria-label="Simatu preferences">
            <section className="simatu-my-profile__preference-group" aria-labelledby="preference-group-discovery">
              <h3 id="preference-group-discovery">Finding the right service</h3>
              <div className="simatu-my-profile__preference-grid">
                <ChoiceCard title="How should I compare providers?" value={choices.budgetApproach} options={CHOICES.budgetApproach} onChange={(value) => setChoice('budgetApproach', value)} />
                <ChoiceCard title="Provider search distance" value={choices.travelRange} options={CHOICES.travelRange} onChange={(value) => setChoice('travelRange', value)} />
                <ChoiceCard title="Appointment timing" value={choices.timingFlexibility} options={CHOICES.timingFlexibility} onChange={(value) => setChoice('timingFlexibility', value)} />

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
