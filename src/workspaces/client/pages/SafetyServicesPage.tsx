import React, { useState } from 'react';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './SafetyServicesPage.css';

const SAFETY_SECTIONS = [
  {
    id: 'before-booking',
    title: 'Choosing a provider',
    heading: 'Know who you are booking',
    summary: 'Take time to review the person offering the service. A clear profile and an open conversation help you make a considered decision.',
    steps: [
      'Read the provider profile and service description. Look for clear, consistent details.',
      'Ask who will carry out the work and whether anyone else will be present.',
      'For regulated work, ask which qualifications, registrations or licences apply. Verify them with the relevant issuing body.',
    ],
  },
  {
    id: 'agree-details',
    title: 'Agreeing the service',
    heading: 'Set expectations before work begins',
    summary: 'Make sure you and the provider have the same understanding of the work, the cost and the arrangements.',
    steps: [
      'Describe the work you need and confirm exactly what is included and excluded.',
      'Agree the full price, call-out fees, materials, timing and service location in writing.',
      'Understand cancellation terms and any deposit before you commit.',
    ],
  },
  {
    id: 'payments',
    title: 'Payments',
    heading: 'Pay with a clear record',
    summary: 'Know what you are paying for, who receives the money and what proof of payment you will keep.',
    steps: [
      'Confirm the total cost and the purpose of each payment before paying.',
      'Independently check the recipient and payment details. Be cautious if bank details change unexpectedly.',
      'Keep receipts and written records of deposits, balances and any agreed changes.',
    ],
  },
  {
    id: 'appointment',
    title: 'Meeting in person',
    heading: 'Keep control of the appointment',
    summary: 'Whether you are visiting a provider or inviting someone to your property, make arrangements that help you feel comfortable.',
    steps: [
      'Check that the person who arrives is the person you agreed to meet.',
      'Tell someone you trust where you are going or who is expected at your property.',
      'If the person, location or requested work differs materially from the agreement, pause and clarify before proceeding.',
    ],
  },
  {
    id: 'concerns',
    title: 'When something feels wrong',
    heading: 'You can stop and reassess',
    summary: 'You do not have to continue with an appointment or arrangement that makes you feel unsafe or pressured.',
    steps: [
      'If it is safe to do so, stop the service and move to a place where you feel secure.',
      'Keep relevant messages, receipts and other records, provided it is safe to do so.',
      'For threats, suspected crime or immediate danger, contact the appropriate emergency service or authority directly.',
    ],
  },
] as const;

export default function SafetyServicesPage() {
  const { goBack } = usePageNavigation('/');
  const [activeSectionId, setActiveSectionId] = useState<string>(SAFETY_SECTIONS[0].id);
  const hero = DISCOVERY_MARKETS.find((item) => item.id === 'home-property') || DISCOVERY_MARKETS[0];
  const activeSection = SAFETY_SECTIONS.find((section) => section.id === activeSectionId) || SAFETY_SECTIONS[0];

  return (
    <DiscoveryPageShell
      title="Safety Services"
      heroImage={hero.image}
      heroAlt={hero.alt}
      onBack={goBack}
      backLabel="Back to previous page"
      showSubcategoryCarousel
      subcategories={SAFETY_SECTIONS}
      subcategoryLabel="Safety topics"
      selectedSubcategoryId={activeSection.id}
      onSubcategorySelect={setActiveSectionId}
    >
      <div className="simatu-safety-page">
        <header className="simatu-safety-page__intro">
          <h2>Make informed choices. Stay in control.</h2>
          <p>Practical guidance for finding a provider, agreeing on a service and meeting with confidence. Take your time, ask questions and proceed when the arrangements feel right.</p>
        </header>

        <section className="simatu-safety-page__emergency" aria-labelledby="safety-emergency-title">
          <h2 id="safety-emergency-title">If you are in immediate danger</h2>
          <p>Move to a safe place and contact emergency services or the police directly. Do not wait for a response from Simatu. Simatu is not an emergency-response service.</p>
        </section>

        <article className="simatu-safety-page__topic" aria-live="polite" aria-atomic="true">
          <header className="simatu-safety-page__topic-heading">
            <h2>{activeSection.heading}</h2>
            <p>{activeSection.summary}</p>
          </header>
          <ul className="simatu-safety-page__steps">
            {activeSection.steps.map((step) => <li key={step}>{step}</li>)}
          </ul>
        </article>

        <p className="simatu-safety-page__boundary">These guidelines are general information, not a safety guarantee or a substitute for emergency assistance, professional advice or checks required for a particular service. Provider information and documents should not be treated as independently verified unless Simatu clearly states exactly what was checked.</p>
      </div>
    </DiscoveryPageShell>
  );
}
