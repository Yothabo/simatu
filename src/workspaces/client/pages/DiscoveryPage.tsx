import React from 'react';
import KineticMoodboard from '../../../systems/homepage/discover/moodboard';

/** Root discovery page: the moodboard occupies the viewport directly. */
export default function DiscoveryPage() {
  return (
    <main className="simatu-discovery-page" style={{ width: '100%', height: '100dvh', minHeight: '100vh', overflow: 'hidden' }}>
      <KineticMoodboard className="simatu-discovery-page__board" colorReveal interactive style={{ width: '100%', height: '100%' }} />
    </main>
  );
}
