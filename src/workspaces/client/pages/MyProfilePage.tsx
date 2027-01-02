import React, { useState } from 'react';
import { DiscoveryPageShell, type SubcategoryCarouselItem } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './MyProfilePage.css';

const PROFILE_SECTIONS: readonly SubcategoryCarouselItem[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'personal', title: 'Personal details' },
  { id: 'contact', title: 'Contact' },
  { id: 'addresses', title: 'Addresses' },
  { id: 'preferences', title: 'Preferences' },
];

const SAMPLE_CLIENT_PROFILE = {
  name: 'Naledi Khumalo',
  preferredName: 'Naledi',
  initials: 'NK',
  email: 'naledi.khumalo@example.com',
  phone: '+27 82 555 0148',
  contactMethod: 'WhatsApp',
  dateOfBirth: 'Not shared',
  homeAddress: 'Randburg, Johannesburg',
  workAddress: 'Not added',
  serviceAreas: ['Randburg', 'Rosebank', 'Sandton'],
  languages: ['English', 'isiZulu'],
  communication: 'Appointment updates and provider messages',
  accessibility: 'No requirements added',
} as const;

type ProfileField = { label: string; value: string; helper?: string };

const PROFILE_FIELDS: Record<string, readonly ProfileField[]> = {
  personal: [
    { label: 'Full name', value: SAMPLE_CLIENT_PROFILE.name },
    { label: 'Preferred name', value: SAMPLE_CLIENT_PROFILE.preferredName },
    { label: 'Date of birth', value: SAMPLE_CLIENT_PROFILE.dateOfBirth, helper: 'Optional. Only share this if a service genuinely requires it.' },
  ],
  contact: [
    { label: 'Email address', value: SAMPLE_CLIENT_PROFILE.email },
    { label: 'Mobile number', value: SAMPLE_CLIENT_PROFILE.phone },
    { label: 'Preferred contact method', value: SAMPLE_CLIENT_PROFILE.contactMethod },
  ],
  addresses: [
    { label: 'Home area', value: SAMPLE_CLIENT_PROFILE.homeAddress, helper: 'A general area is enough for discovery. Share the full service address privately when needed.' },
    { label: 'Work address', value: SAMPLE_CLIENT_PROFILE.workAddress },
    { label: 'Preferred service areas', value: SAMPLE_CLIENT_PROFILE.serviceAreas.join(' · ') },
  ],
  preferences: [
    { label: 'Languages', value: SAMPLE_CLIENT_PROFILE.languages.join(' · ') },
    { label: 'Communication', value: SAMPLE_CLIENT_PROFILE.communication },
    { label: 'Accessibility requirements', value: SAMPLE_CLIENT_PROFILE.accessibility },
  ],
};

function ProfileFieldList({ fields }: { fields: readonly ProfileField[] }) {
  return (
    <section className="simatu-my-profile__fields" aria-label="Profile information">
      {fields.map((field) => (
        <article className="simatu-my-profile__field" key={field.label}>
          <div className="simatu-my-profile__field-copy">
            <h3>{field.label}</h3>
            {field.helper && <p>{field.helper}</p>}
          </div>
          <span>{field.value}</span>
        </article>
      ))}
    </section>
  );
}

export default function MyProfilePage() {
  const { goBack } = usePageNavigation('/');
  const [activeSection, setActiveSection] = useState('overview');
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];
  const activeTitle = PROFILE_SECTIONS.find((item) => item.id === activeSection)?.title || 'Overview';

  const overviewFields: readonly ProfileField[] = [
    { label: 'Email address', value: SAMPLE_CLIENT_PROFILE.email },
    { label: 'Mobile number', value: SAMPLE_CLIENT_PROFILE.phone },
    { label: 'Home area', value: SAMPLE_CLIENT_PROFILE.homeAddress },
    { label: 'Preferred contact', value: SAMPLE_CLIENT_PROFILE.contactMethod },
  ];

  return (
    <DiscoveryPageShell
      title="My Profile"
      heroImage={hero.image}
      heroAlt={hero.alt}
      onBack={goBack}
      backLabel="Back to previous page"
      showSubcategoryCarousel
      subcategories={PROFILE_SECTIONS}
      subcategoryLabel="Profile sections"
      selectedSubcategoryId={activeSection}
      onSubcategorySelect={setActiveSection}
    >
      <div className="simatu-my-profile">
        <section className="simatu-my-profile__identity" aria-label="Account identity">
          <div className="simatu-my-profile__avatar" aria-hidden="true">{SAMPLE_CLIENT_PROFILE.initials}</div>
          <div className="simatu-my-profile__identity-copy">
            <h2>{SAMPLE_CLIENT_PROFILE.name}</h2>
            <p>Client account · Johannesburg</p>
          </div>
        </section>

        <header className="simatu-my-profile__intro">
          <h2>{activeTitle}</h2>
          <p>Your personal details help coordinate bookings and communication. You control what you share with each provider.</p>
        </header>

        {activeSection === 'overview' ? (
          <>
            <ProfileFieldList fields={overviewFields} />
            <section className="simatu-my-profile__privacy">
              <h3>Your information, your choice</h3>
              <p>Your private contact details and exact address should only be shared when they are needed to arrange a service. A provider should not need your account passwords, banking PINs or one-time codes.</p>
            </section>
          </>
        ) : (
          <ProfileFieldList fields={PROFILE_FIELDS[activeSection] || PROFILE_FIELDS.personal} />
        )}

        <p className="simatu-my-profile__sample-note">Sample client information for UI review only. These details are fictional and are not connected to an account or database.</p>
      </div>
    </DiscoveryPageShell>
  );
}
