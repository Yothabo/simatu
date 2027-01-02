import React from 'react';
import { FaCalendarCheck, FaShareAlt } from 'react-icons/fa';
import { useParams } from 'react-router-dom';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { INITIAL_CONVERSATIONS } from '../../../systems/homepage/discover/dock/panels/provider-chats/provider-chat.fixtures';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';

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
  const { goBack, openPage } = usePageNavigation('/');
  const provider = INITIAL_CONVERSATIONS.find((item) => item.id === providerId);
  const providerCategory = DISCOVERY_MARKETS.find((item) => item.id === PROVIDER_CATEGORY_BY_ID[providerId]);
  const fallbackCategory = DISCOVERY_MARKETS[0];
  const heroImage = provider?.avatar || providerCategory?.image || fallbackCategory.image;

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
      <DiscoveryPageShell
        title="Provider unavailable"
        heroImage={fallbackCategory.image}
        heroAlt={fallbackCategory.alt}
        onBack={goBack}
        backLabel="Back to previous page"
      >
        <p>This provider profile could not be found.</p>
      </DiscoveryPageShell>
    );
  }

  return (
    <DiscoveryPageShell
      title={provider.provider}
      heroImage={heroImage}
      heroAlt={providerCategory?.alt || provider.provider + ' service cover'}
      onBack={goBack}
      backLabel="Back to previous page"
      showSubcategoryCarousel
      showEmptyTrack
      subcategoryLabel="Provider subcategories"
      actions={[
        { id: 'bookings', label: 'View bookings', icon: <FaCalendarCheck aria-hidden="true" />, onClick: () => openPage('/activity/bookings') },
        { id: 'share-provider', label: 'Share provider profile', icon: <FaShareAlt aria-hidden="true" />, onClick: () => { void shareProfile(); } },
      ]}
    />
  );
}
