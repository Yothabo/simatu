import React from 'react';
import './NotFound.css';
import { DiscoveryPageShell } from '../design-system';
import { usePageNavigation } from '../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../systems/homepage/discover/discovery-taxonomy';

export default function NotFound() {
  const { goBack } = usePageNavigation('/');
  const hero = DISCOVERY_MARKETS[0];

  return (
    <DiscoveryPageShell
      title="Page not found"
      heroImage={hero.image}
      heroAlt={hero.alt}
      onBack={goBack}
      backLabel="Back to previous page"
    >
      <section className="simatu-not-found" aria-labelledby="simatu-not-found-title">
        <h2 id="simatu-not-found-title">We couldn't find that page.</h2>
        <p>The address may be incorrect, or the page may have moved. Use the back control to return to where you came from.</p>
      </section>
    </DiscoveryPageShell>
  );
}
