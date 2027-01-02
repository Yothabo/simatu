import React, { useState } from 'react';
import { FaCalendarCheck, FaShareAlt } from 'react-icons/fa';
import { useParams } from 'react-router-dom';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { INITIAL_CONVERSATIONS } from '../../../systems/homepage/discover/dock/panels/provider-chats/provider-chat.fixtures';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import { SAMPLE_PROVIDER_PROFILE } from './provider-profile.fixture';
import './ProviderProfilePage.css';

interface ProviderServicePreview {
  id: string;
  title: string;
  description: string;
  price?: string;
}

const PROVIDER_SERVICES: Readonly<Record<string, readonly ProviderServicePreview[]>> = {
  cleaning: SAMPLE_PROVIDER_PROFILE.services,
  braiding: [
    { id: 'knotless-braids', title: 'Knotless braids', description: 'Protective knotless braid styles in different lengths.' },
    { id: 'cornrows', title: 'Cornrows', description: 'Classic and contemporary cornrow styling.' },
    { id: 'protective-styling', title: 'Protective styling', description: 'Protective styles tailored to your preferred look.' },
  ],
  plumbing: [
    { id: 'leak-repairs', title: 'Leak repairs', description: 'Inspection and repair of common household water leaks.' },
    { id: 'taps-fixtures', title: 'Taps and fixtures', description: 'Repair or replacement of taps and plumbing fixtures.' },
    { id: 'drain-clearing', title: 'Drain clearing', description: 'Help with blocked sinks and drains.' },
  ],
  makeup: [
    { id: 'bridal-makeup', title: 'Bridal makeup', description: 'Makeup services for weddings and bridal events.' },
    { id: 'occasion-makeup', title: 'Occasion makeup', description: 'Makeup for celebrations and special occasions.' },
    { id: 'makeup-lessons', title: 'Makeup lessons', description: 'Guided sessions to build everyday makeup skills.' },
  ],
  photography: [
    { id: 'portraits', title: 'Portraits', description: 'Individual and family portrait photography.' },
    { id: 'events', title: 'Events', description: 'Photography coverage for personal and community events.' },
    { id: 'family-sessions', title: 'Family sessions', description: 'Relaxed photo sessions for families and groups.' },
  ],
  garden: [
    { id: 'garden-maintenance', title: 'Garden maintenance', description: 'General upkeep to keep outdoor spaces neat.' },
    { id: 'lawn-care', title: 'Lawn care', description: 'Lawn cutting and routine grass maintenance.' },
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
  const sampleProfile = providerId === SAMPLE_PROVIDER_PROFILE.id ? SAMPLE_PROVIDER_PROFILE : null;
  const services = PROVIDER_SERVICES[providerId] || [];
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
      <DiscoveryPageShell title="Provider unavailable" heroImage={fallbackCategory.image} heroAlt={fallbackCategory.alt} onBack={goBack} backLabel="Back to previous page">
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
      subcategoryLabel="Services"
      actions={[
        { id: 'bookings', label: 'View bookings', icon: <FaCalendarCheck aria-hidden="true" />, onClick: () => openPage('/activity/bookings') },
        { id: 'share-provider', label: 'Share provider profile', icon: <FaShareAlt aria-hidden="true" />, onClick: () => { void shareProfile(); } },
      ]}
    >
      <div className="simatu-provider-profile">
        {selectedService && (
          <section className="simatu-provider-profile__service" aria-live="polite">
            <div className="simatu-provider-profile__service-heading">
              <h2>{selectedService.title}</h2>
              {selectedService.price && <strong>{selectedService.price}</strong>}
            </div>
            <p>{selectedService.description}</p>
            {sampleProfile && <p className="simatu-provider-profile__note">{sampleProfile.bookingNote}</p>}
          </section>
        )}

        {sampleProfile && (
          <>
            <section className="simatu-provider-profile__facts" aria-label="Provider details">
              <article><span>Based in</span><strong>{sampleProfile.location}</strong></article>
              <article><span>Service area</span><strong>{sampleProfile.serviceRadius}</strong></article>
              <article><span>Availability</span><strong>{sampleProfile.availability}</strong></article>
              <article><span>Response time</span><strong>{sampleProfile.responseTime}</strong></article>
              <article><span>Experience</span><strong>{sampleProfile.experienceYears} years</strong></article>
            </section>

            <section className="simatu-provider-profile__section">
              <h2>Recent work</h2>
              <div className="simatu-provider-profile__work-list">
                {sampleProfile.portfolio.map((item) => (
                  <article key={item.id}>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </article>
                ))}
              </div>
            </section>
            <p className="simatu-provider-profile__sample-note">Fictional sample provider for UI review. Prices and details are illustrative, not a real offer.</p>
          </>
        )}

        {!sampleProfile && !selectedService && (
          <p className="simatu-provider-profile__empty">This provider is still adding their services.</p>
        )}
      </div>
    </DiscoveryPageShell>
  );
}
