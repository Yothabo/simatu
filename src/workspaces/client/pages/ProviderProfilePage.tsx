import './ProviderProfilePage.css';
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { INITIAL_CONVERSATIONS } from '../../../systems/homepage/discover/dock/panels/provider-chats/provider-chat.fixtures';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import ProviderProfileToolbar from './ProviderProfileToolbar';
import SubcategoryTrack from '../../../systems/homepage/discover/moodboard/components/SubcategoryTrack';

const PROVIDER_CATEGORY_BY_ID: Readonly<Record<string, string>> = {
  cleaning: 'cleaning-hygiene',
  braiding: 'beauty-grooming',
  plumbing: 'home-property',
  makeup: 'beauty-grooming',
  photography: 'creative-media',
  garden: 'agriculture-outdoor',
};

export default function ProviderProfilePage() {
  const { providerId = '' } = useParams<{ providerId: string }>();
  const navigate = useNavigate();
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

  return (
    <main className="provider-profile-page">
      <section className="provider-profile-hero" aria-labelledby="provider-profile-name">
        {heroImage && <img className="provider-profile-hero__image" src={heroImage} alt={providerCategory?.alt || provider.provider + ' service cover'} />}
        <div className="provider-profile-hero__shade" aria-hidden="true" />
        <ProviderProfileToolbar onBack={() => navigate('/')} onBookings={() => navigate('/activity/bookings')} onShare={() => { void shareProfile(); }} />
        <SubcategoryTrack items={[]} selectedId={null} onSelect={() => undefined} onScroll={() => undefined} ariaLabel="Provider subcategories" />
        <div className="provider-profile-hero__identity">
          <h1 id="provider-profile-name">{provider.provider}</h1>
        </div>
      </section>

      <section className="provider-profile-subcategory-panel" aria-label="Provider subcategories" />

    </main>
  );
}
