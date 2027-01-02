import './ProviderProfilePage.css';
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { INITIAL_CONVERSATIONS } from '../../../systems/homepage/discover/dock/panels/provider-chats/provider-chat.fixtures';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import ProviderProfileToolbar from './ProviderProfileToolbar';

const PROFILE_SECTIONS = ['Overview', 'Services', 'Gallery', 'Availability', 'Reviews'] as const;
const PROVIDER_CATEGORY_BY_ID: Readonly<Record<string, string>> = {
  cleaning: 'cleaning-hygiene',
  braiding: 'beauty-grooming',
  plumbing: 'home-property',
  makeup: 'beauty-grooming',
  photography: 'creative-media',
  garden: 'agriculture-outdoor',
};
type ProfileSection = typeof PROFILE_SECTIONS[number];

export default function ProviderProfilePage() {
  const { providerId = '' } = useParams<{ providerId: string }>();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState<ProfileSection>('Overview');
  const provider = INITIAL_CONVERSATIONS.find((item) => item.id === providerId);
  const providerCategory = DISCOVERY_MARKETS.find((item) => item.id === PROVIDER_CATEGORY_BY_ID[providerId]);
  const heroImage = provider?.avatar || providerCategory?.image || DISCOVERY_MARKETS[0]?.image;

  const shareProfile = async () => {
    if (!provider) return;
    const shareData = { title: provider.provider, text: 'View ' + provider.provider + ' on Simatu.', url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(shareData.text + ' ' + shareData.url);
    } catch {
      // Dismissing the native share sheet should not interrupt profile browsing.
    }
  };

  if (!provider) {
    return (
      <main className="provider-profile-page is-unavailable">
        <header className="provider-profile-empty">
          <h1>Provider unavailable</h1>
          <p>This provider profile could not be found.</p>
          <button type="button" onClick={() => navigate('/')}>Back to Moodboard</button>
        </header>
      </main>
    );
  }

  const initials = provider.provider.trim().split(/\\s+/).slice(0, 2).map((part) => Array.from(part)[0]?.toLocaleUpperCase() || '').join('');

  return (
    <main className="provider-profile-page">
      <section className="provider-profile-hero" aria-labelledby="provider-profile-name">
        {heroImage && <img className="provider-profile-hero__image" src={heroImage} alt={providerCategory?.alt || provider.provider + ' service cover'} />}
        <div className="provider-profile-hero__shade" aria-hidden="true" />
        <ProviderProfileToolbar onBack={() => navigate('/')} onBookings={() => navigate('/activity/bookings')} onShare={() => { void shareProfile(); }} />
        <div className="provider-profile-hero__identity">
          <p className="provider-profile-hero__eyebrow">Service provider</p>
          <h1 id="provider-profile-name">{provider.provider}</h1>
        </div>
        <nav className="provider-profile-section-track" aria-label="Provider details">
          {PROFILE_SECTIONS.map((section) => (
            <button key={section} type="button" className="provider-profile-section-chip" aria-pressed={activeSection === section} onClick={() => setActiveSection(section)}>{section}</button>
          ))}
        </nav>
      </section>

      <section className="provider-profile-details" aria-live="polite">
        {activeSection === 'Overview' && (
          <div className="provider-profile-detail-section">
            <h2>About</h2>
            <p className="provider-profile-empty-copy">Provider introduction and business details will appear here when this provider completes their profile.</p>
          </div>
        )}
        {activeSection === 'Services' && (
          <div className="provider-profile-detail-section">
            <h2>Services</h2>
            <p className="provider-profile-empty-copy">Services, descriptions and pricing will appear here when provider service information is connected.</p>
          </div>
        )}
        {activeSection === 'Gallery' && (
          <div className="provider-profile-detail-section">
            <h2>Gallery</h2>
            <p className="provider-profile-empty-copy">Work samples and service images will appear here when the provider adds them.</p>
          </div>
        )}
        {activeSection === 'Availability' && (
          <div className="provider-profile-detail-section">
            <h2>Availability</h2>
            <p className="provider-profile-empty-copy">Availability and booking options will appear here when provider scheduling is connected.</p>
          </div>
        )}
        {activeSection === 'Reviews' && (
          <div className="provider-profile-detail-section">
            <h2>Reviews</h2>
            <p className="provider-profile-empty-copy">Reviews will be available after verified service completion. Ratings are not collected from chat.</p>
          </div>
        )}
      </section>
    </main>
  );
}
