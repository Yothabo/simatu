import React from 'react';
import { useLocation } from 'react-router-dom';
import KineticMoodboard from '../../../systems/homepage/discover/moodboard';

/** Root discovery page: the moodboard occupies the viewport directly. */
export default function DiscoveryPage() {
  const location = useLocation();
  const initialDiscoveryId = (location.state as { simatuOpenDiscoveryId?: string } | null)?.simatuOpenDiscoveryId;
  return (
    <main className="simatu-discovery-page" style={{ width: '100%', height: '100dvh', minHeight: '100vh', overflow: 'hidden' }}>
      <KineticMoodboard className="simatu-discovery-page__board" colorReveal interactive initialDiscoveryId={initialDiscoveryId} style={{ width: '100%', height: '100%' }} />
    </main>
  );
}
