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

const PROFILE_FIELDS: Record<string, readonly { label: string; value: string; helper?: string }[]> = {
  overview: [
    { label: 'Full name', value: 'Not added yet', helper: 'Add your name so providers know who they are assisting.' },
    { label: 'Email address', value: 'Not added yet' },
    { label: 'Phone number', value: 'Not added yet' },
  ],
  personal: [
    { label: 'Full name', value: 'Not added yet' },
    { label: 'Date of birth', value: 'Not added yet' },
    { label: 'Preferred name', value: 'Not added yet' },
  ],
  contact: [
    { label: 'Email address', value: 'Not added yet' },
    { label: 'Mobile number', value: 'Not added yet' },
    { label: 'Preferred contact method', value: 'Not selected' },
  ],
  addresses: [
    { label: 'Home address', value: 'No address added' },
    { label: 'Work address', value: 'No address added' },
    { label: 'Other locations', value: 'No locations added' },
  ],
  preferences: [
    { label: 'Preferred service areas', value: 'Not selected' },
    { label: 'Communication preferences', value: 'Not set' },
    { label: 'Accessibility requirements', value: 'Not added' },
  ],
};

export default function MyProfilePage() {
  const { goBack } = usePageNavigation('/');
  const [activeSection, setActiveSection] = useState('overview');
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];
  const fields = PROFILE_FIELDS[activeSection] || PROFILE_FIELDS.overview;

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
        <header className="simatu-my-profile__intro">
          <p className="simatu-my-profile__eyebrow">YOUR ACCOUNT</p>
          <h2>{PROFILE_SECTIONS.find((item) => item.id === activeSection)?.title || 'Overview'}</h2>
          <p>Manage the details and preferences connected to your Simatu account.</p>
        </header>
        <section className="simatu-my-profile__fields" aria-label="Profile information">
          {fields.map((field) => (
            <article className="simatu-my-profile__field" key={field.label}>
              <div>
                <h3>{field.label}</h3>
                {field.helper && <p>{field.helper}</p>}
              </div>
              <span>{field.value}</span>
            </article>
          ))}
        </section>
        <p className="simatu-my-profile__note">Profile editing and saved information will be connected when the account backend is implemented.</p>
      </div>
    </DiscoveryPageShell>
  );
}
