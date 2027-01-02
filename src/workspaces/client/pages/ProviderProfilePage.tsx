import React, { useMemo, useState } from 'react';
import { FaCalendarCheck, FaShareAlt } from 'react-icons/fa';
import { useParams } from 'react-router-dom';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { INITIAL_CONVERSATIONS } from '../../../systems/homepage/discover/dock/panels/provider-chats/provider-chat.fixtures';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './ProviderProfilePage.css';


interface ProviderServicePreview {
  id: string;
  title: string;
  description: string;
}

const PROVIDER_SERVICES: Readonly<Record<string, readonly ProviderServicePreview[]>> = {
  cleaning: [
    { id: 'home-cleaning', title: 'Home cleaning', description: 'Routine cleaning for living spaces, kitchens and bathrooms.' },
    { id: 'deep-cleaning', title: 'Deep cleaning', description: 'A detailed clean for spaces that need extra attention.' },
    { id: 'move-cleaning', title: 'Move-in & move-out', description: 'Cleaning support before moving in or handing a property over.' },
    { id: 'office-cleaning', title: 'Office cleaning', description: 'Cleaning for small offices and shared workspaces.' },
  ],
  braiding: [
    { id: 'knotless-braids', title: 'Knotless braids', description: 'Protective knotless braid styles in different lengths.' },
    { id: 'cornrows', title: 'Cornrows', description: 'Classic and contemporary cornrow styling.' },
    { id: 'protective-styling', title: 'Protective styling', description: 'Protective styles tailored to your preferred look.' },
    { id: 'wash-treatment', title: 'Wash & treatment', description: 'Hair washing and treatment before or between styles.' },
  ],
  plumbing: [
    { id: 'leak-repairs', title: 'Leak repairs', description: 'Inspection and repair of common household water leaks.' },
    { id: 'taps-fixtures', title: 'Taps & fixtures', description: 'Repair or replacement of taps and plumbing fixtures.' },
    { id: 'drain-clearing', title: 'Drain clearing', description: 'Help with blocked sinks, drains and related issues.' },
    { id: 'installations', title: 'Installations', description: 'Installation of selected household plumbing fittings.' },
  ],
  makeup: [
    { id: 'bridal-makeup', title: 'Bridal makeup', description: 'Makeup services for weddings and bridal events.' },
    { id: 'occasion-makeup', title: 'Occasion makeup', description: 'Makeup for celebrations and special occasions.' },
    { id: 'photoshoot-makeup', title: 'Photoshoot makeup', description: 'Camera-ready makeup for portrait and studio sessions.' },
    { id: 'makeup-lessons', title: 'Makeup lessons', description: 'Guided sessions to build everyday makeup skills.' },
  ],
  photography: [
    { id: 'portraits', title: 'Portraits', description: 'Individual and family portrait photography.' },
    { id: 'events', title: 'Events', description: 'Photography coverage for personal and community events.' },
    { id: 'product-photography', title: 'Product photography', description: 'Clean product images for catalogues and online profiles.' },
    { id: 'family-sessions', title: 'Family sessions', description: 'Relaxed photo sessions for families and groups.' },
  ],
  garden: [
    { id: 'garden-maintenance', title: 'Garden maintenance', description: 'General upkeep to keep outdoor spaces neat.' },
    { id: 'lawn-care', title: 'Lawn care', description: 'Lawn cutting and routine grass maintenance.' },
    { id: 'hedge-trimming', title: 'Hedge trimming', description: 'Shaping and trimming of hedges and shrubs.' },
    { id: 'garden-cleanups', title: 'Garden clean-ups', description: 'Removal of garden debris and seasonal tidy-ups.' },
  ],
};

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
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const provider = INITIAL_CONVERSATIONS.find((item) => item.id === providerId);
  const providerCategory = DISCOVERY_MARKETS.find((item) => item.id === PROVIDER_CATEGORY_BY_ID[providerId]);
  const fallbackCategory = DISCOVERY_MARKETS[0];
  const heroImage = provider?.avatar || providerCategory?.image || fallbackCategory.image;
  const services = useMemo(() => PROVIDER_SERVICES[providerId] || [], [providerId]);
  const selectedService = services.find((service) => service.id === selectedServiceId) || services[0];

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
      subcategories={services}
      selectedSubcategoryId={selectedService?.id || null}
      onSubcategorySelect={setSelectedServiceId}
      subcategoryLabel="Provider services"
      actions={[
        { id: 'bookings', label: 'View bookings', icon: <FaCalendarCheck aria-hidden="true" />, onClick: () => openPage('/activity/bookings') },
        { id: 'share-provider', label: 'Share provider profile', icon: <FaShareAlt aria-hidden="true" />, onClick: () => { void shareProfile(); } },
      ]}
    >
      {selectedService && (
        <section className="simatu-provider-profile__service" aria-live="polite">
          <p className="simatu-provider-profile__eyebrow">SERVICE</p>
          <h2>{selectedService.title}</h2>
          <p>{selectedService.description}</p>
        </section>
      )}
    </DiscoveryPageShell>
  );
}
