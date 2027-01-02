import React from 'react';
import MyProfilePage from './MyProfilePage';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import { useLocation } from 'react-router-dom';

const PAGE_TITLES: Record<string, string> = {
  '/saved': 'Saved',
  '/profile': 'Profile',
  '/settings': 'Preferences',
  '/help': 'Help & Support',
  '/contact': 'Contact Simatu',
};

export default function ClientAccountPages() {
  const { pathname } = useLocation();
  const { goBack } = usePageNavigation('/');
  if (['/profile', '/saved', '/settings'].includes(pathname)) return <MyProfilePage />;
  const title = PAGE_TITLES[pathname] || PAGE_TITLES['/profile'];
  const hero = DISCOVERY_MARKETS[1] || DISCOVERY_MARKETS[0];

  return (
    <DiscoveryPageShell
      title={title}
      heroImage={hero.image}
      heroAlt={hero.alt}
      onBack={goBack}
      backLabel="Back to previous page"
    />
  );
}
