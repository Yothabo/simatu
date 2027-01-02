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

function PenIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z" /></svg>;
}

function SaveIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h12l4 4v14H3V3h2Zm2 0v6h9V3M7 21v-8h10v8" /></svg>;
}

function CancelIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}

function EditableContactDetail({
  title,
  value,
  type,
  onSave,
}: {
  title: string;
  value: string;
  type: 'email' | 'tel';
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const editorRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editing || !editorRef.current) return;
    editorRef.current.focus();
  }, [editing]);

  useEffect(() => {
    if (!editing) return;
    const discardOnOutsidePointer = (event: PointerEvent) => {
      const card = editorRef.current?.closest('.simatu-my-profile__profile-detail');
      if (card && event.target instanceof Node && !card.contains(event.target)) {
        setEditing(false);
        setDraft('');
        setError('');
      }
    };
    document.addEventListener('pointerdown', discardOnOutsidePointer);
    return () => document.removeEventListener('pointerdown', discardOnOutsidePointer);
  }, [editing]);

  const save = () => {
    const nextValue = draft.trim();
    const valid = type === 'email'
      ? /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(nextValue)
      : /^\\+?[0-9][0-9\\s()-]{7,17}$/.test(nextValue);

    if (!valid) {
      setError(type === 'email' ? 'Enter a valid email address.' : 'Enter a valid mobile number.');
      return;
    }

    onSave(nextValue);
    setEditing(false);
    setDraft('');
    setError('');
  };

  const startEditing = () => {
    if (editing) return;
    setDraft('');
    setError('');
    setEditing(true);
  };

  return (
    <article
      className="simatu-my-profile__profile-detail"
      onClick={startEditing}
      onKeyDown={(event) => {
        if (!editing && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          startEditing();
        }
      }}
      role={editing ? undefined : 'button'}
      tabIndex={editing ? undefined : 0}
      aria-label={editing ? undefined : 'Edit ' + title.toLowerCase()}
    >
      <div className="simatu-my-profile__detail-heading">
        <span>{title}</span>
        {editing && draft.trim() && (
          <button
            className="simatu-my-profile__icon-action"
            type="button"
            aria-label={'Save ' + title.toLowerCase()}
            title="Save"
            onClick={(event) => {
              event.stopPropagation();
              save();
            }}
          >
            <SaveIcon />
          </button>
        )}
      </div>
      {editing ? (
        <>
          <div
            ref={editorRef}
            className="simatu-my-profile__contact-editor"
            role="textbox"
            aria-label={title}
            aria-multiline="false"
            aria-invalid={Boolean(error)}
            contentEditable
            suppressContentEditableWarning
            spellCheck={false}
            data-placeholder={value}
            data-empty={draft.trim().length === 0 ? 'true' : 'false'}
            onInput={(event) => {
              setDraft(event.currentTarget.textContent || '');
              setError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                save();
              }
            }}
          />
          {error && <span className="simatu-my-profile__field-error" role="alert">{error}</span>}
        </>
      ) : (
        <strong>{value}</strong>
      )}
    </article>
  );
}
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
  const [switchDirection, setSwitchDirection] = useState<'forward' | 'backward' | 'none'>('none');
  useEffect(() => {
    setSwitchDirection('none');
    setActiveSection(routeSection);
  }, [routeSection]);
  const [choices, setChoices] = useState<Record<ChoiceId, string>>({
    budgetApproach: 'balanced',
    travelRange: '20',
    timingFlexibility: 'flexible',
    counterofferAuthority: 'approval',
  });
  const [toggles, setToggles] = useState(TOGGLE_DEFAULTS);
  const [email, setEmail] = useState(CLIENT.email);
  const [mobileNumber, setMobileNumber] = useState(CLIENT.phone);
  const [profilePhoto, setProfilePhoto] = useState('');
  const photoInputRef = React.useRef<HTMLInputElement>(null);
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];
  const activeTitle = PROFILE_SECTIONS.find((item) => item.id === activeSection)?.title || 'Profile';

  const setChoice = (id: ChoiceId, value: string) => setChoices((current) => ({ ...current, [id]: value }));
  const togglePreference = (id: ToggleId) => setToggles((current) => ({ ...current, [id]: !current[id] }));
  const selectAccountSection = (nextId: string) => {
    const currentIndex = PROFILE_SECTIONS.findIndex((item) => item.id === activeSection);
    const nextIndex = PROFILE_SECTIONS.findIndex((item) => item.id === nextId);
    if (nextIndex < 0 || nextIndex === currentIndex) return;
    setSwitchDirection(nextIndex > currentIndex ? 'forward' : 'backward');
    setActiveSection(nextId);
  };

  return (
    <DiscoveryPageShell
      title={CLIENT.name}
      heroImage={hero.image}
      heroAlt={hero.alt}
      onBack={goBack}
      backLabel="Back to previous page"
      contentClassName="simatu-account-swipe"
      showSubcategoryCarousel={false}
      subcategories={PROFILE_SECTIONS}
      subcategoryLabel="Account"
      selectedSubcategoryId={activeSection}
      onSubcategorySelect={selectAccountSection}
    >
      <div key={activeSection} className={`simatu-my-profile${switchDirection === 'none' ? '' : ` simatu-my-profile--${switchDirection}`}`}>
        {activeSection === 'profile' && (
          <section className="simatu-my-profile__section" aria-label="Client profile">
            <div className="simatu-my-profile__profile-details">
              <article
                className="simatu-my-profile__profile-photo-card"
                role="button"
                tabIndex={0}
                aria-label="Edit profile photo"
                onClick={() => photoInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    photoInputRef.current?.click();
                  }
                }}
              >
                <div className="simatu-my-profile__detail-heading">
                  <span>Profile photo</span>
                </div>
                <div className="simatu-my-profile__avatar" aria-label="Profile photo">
                  {profilePhoto ? <img src={profilePhoto} alt="" /> : <svg className="simatu-my-profile__avatar-add" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>}
                </div>
                <input ref={photoInputRef} className="simatu-my-profile__photo-input" type="file" accept="image/*" aria-label="Choose profile photo" onClick={(event) => event.stopPropagation()} onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => { if (typeof reader.result === "string") setProfilePhoto(reader.result); };
                  reader.readAsDataURL(file);
                  event.target.value = "";
                }} />
              </article>
              <EditableContactDetail title="Email" value={email} type="email" onSave={setEmail} />
              <EditableContactDetail title="Mobile" value={mobileNumber} type="tel" onSave={setMobileNumber} />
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
