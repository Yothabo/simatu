import React from 'react';
import KineticMoodboard from '../discover/KineticMoodboard';

/** Root discovery page: render the moodboard directly, with no entry screen. */
export default function DiscoveryPage() {
  return (
    <main className="simatu-discovery-page">
      <KineticMoodboard className="simatu-discovery-page__board" colorReveal interactive />
    </main>
  );
}
