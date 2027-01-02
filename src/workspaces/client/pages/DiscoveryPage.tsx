import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import KineticMoodboard from '../../../systems/homepage/discover/moodboard';
import type { MoodboardItem } from '../../../systems/homepage/discover/moodboard/model/moodboard.types';

/** Root discovery page: the moodboard occupies the viewport directly. */
export default function DiscoveryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = location.state as { simatuOpenDiscovery?: MoodboardItem; simatuOpenDiscoveryId?: string; simatuReturnToSaved?: boolean } | null;
  const initialDiscovery = routeState?.simatuOpenDiscovery;
  const initialDiscoveryId = routeState?.simatuOpenDiscoveryId;
  const returnToSaved = routeState?.simatuReturnToSaved === true;
  const closeOpenedCategory = () => {
    if (returnToSaved) {
      navigate('/saved', { replace: true, state: null });
      return;
    }
    // Normal Moodboard category closing remains local to the board.
    // The callback is omitted below unless this route was entered from Saved.
  };
  return (
    <main className="simatu-discovery-page" style={{ width: '100%', height: '100dvh', minHeight: '100vh', overflow: 'hidden' }}>
      <KineticMoodboard
        className="simatu-discovery-page__board"
        colorReveal
        interactive
        initialDiscoveryId={initialDiscoveryId}
        initialDiscovery={initialDiscovery}
        onCategoryClose={returnToSaved ? closeOpenedCategory : undefined}
        style={{ width: '100%', height: '100%' }}
      />
    </main>
  );
}
