import React from 'react';
import KineticMoodboard from '../discover/KineticMoodboard';

/** The moodboard is the root discovery experience. No entry screen or hero. */
export default function DiscoveryPage() {
  return <main className="simatu-discovery-page"><KineticMoodboard className="simatu-discovery-page__board" colorReveal interactive /></main>;
}
