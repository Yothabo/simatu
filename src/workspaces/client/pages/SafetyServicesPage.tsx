import React, { useState } from 'react';
import {
  FaExclamationTriangle, FaShieldAlt, FaClipboardCheck, FaMapMarkerAlt,
  FaUserCheck, FaComments, FaInfoCircle, FaCreditCard,
} from 'react-icons/fa';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './SafetyServicesPage.css';

const SAFETY_SECTIONS = [
  {
    id: 'before-booking',
    title: 'Before booking',
    icon: FaUserCheck,
    heading: 'Get comfortable with the provider',
    summary: 'Take a moment to understand who you are considering and whether the service is right for you.',
    steps: [
      'Review the provider’s profile, service details and available information.',
      'Ask who will carry out the work and whether anyone else will attend.',
      'For regulated work, ask about relevant qualifications, registration or licences.',
    ],
  },
  {
    id: 'agree-details',
    title: 'Agree the details',
    icon: FaClipboardCheck,
    heading: 'Be clear about the work',
    summary: 'A clear agreement helps prevent misunderstandings before the appointment starts.',
    steps: [
      'Confirm what is included, what is excluded and what the provider will deliver.',
      'Agree on the price, call-out fees, materials, timing and service location.',
      'Discuss cancellation terms and any deposit before making a commitment.',
    ],
  },
  {
    id: 'payments',
    title: 'Payments',
    icon: FaCreditCard,
    heading: 'Understand where your money goes',
    summary: 'Never feel pressured to pay before you understand the amount and the reason for the payment.',
    steps: [
      'Confirm the total amount and what each payment covers.',
      'Check the recipient and payment details independently before transferring money.',
      'Keep receipts and written records of deposits, balances and agreed changes.',
    ],
  },
  {
    id: 'appointment',
    title: 'At the appointment',
    icon: FaMapMarkerAlt,
    heading: 'Stay aware when meeting in person',
    summary: 'Use sensible precautions whether you are visiting a provider or welcoming someone to your property.',
    steps: [
      'Check that the person who arrives matches the details agreed with you.',
      'Consider telling someone you trust who is visiting or where you are going.',
      'Do not proceed if the identity, circumstances or requested work materially differ from what was agreed.',
    ],
  },
  {
    id: 'concerns',
    title: 'If concerned',
    icon: FaComments,
    heading: 'Pause when something feels wrong',
    summary: 'You can stop and reassess an arrangement if you feel uncomfortable or notice something unexpected.',
    steps: [
      'If it is safe, pause the service and move away from the situation.',
      'Keep relevant messages, receipts or other records if doing so is safe.',
      'For threats, suspected crime or immediate danger, contact the appropriate local emergency service or authority.',
    ],
  },
] as const;

export default function SafetyServicesPage() {
  const { goBack } = usePageNavigation('/');
  const [activeSectionId, setActiveSectionId] = useState<string>(SAFETY_SECTIONS[0].id);
  const hero = DISCOVERY_MARKETS.find((item) => item.id === 'home-property') || DISCOVERY_MARKETS[0];
  const activeSection = SAFETY_SECTIONS.find((section) => section.id === activeSectionId) || SAFETY_SECTIONS[0];
  const ActiveIcon = activeSection.icon;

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
        <section className="simatu-safety-page__intro">
          <span className="simatu-safety-page__intro-icon"><FaShieldAlt aria-hidden="true" /></span>
          <div>
            <p className="simatu-safety-page__eyebrow">YOUR SAFETY MATTERS</p>
            <p>Practical guidance for choosing a provider, agreeing on a service and meeting in person. Take your time and only proceed when you feel comfortable.</p>
          </div>
        </section>

        <section className="simatu-safety-page__emergency" aria-labelledby="safety-emergency-title">
          <span className="simatu-safety-page__alert-icon"><FaExclamationTriangle aria-hidden="true" /></span>
          <div>
            <h2 id="safety-emergency-title">In immediate danger?</h2>
            <p>Move to a safe place and contact local emergency services or the police directly. Do not wait for a response from Simatu. Simatu is not an emergency-response service.</p>
          </div>
        </section>

        <section className="simatu-safety-page__topic" aria-live="polite" aria-atomic="true">
          <div className="simatu-safety-page__topic-heading">
            <span className="simatu-safety-page__topic-icon"><ActiveIcon aria-hidden="true" /></span>
            <div>
              <p className="simatu-safety-page__eyebrow">SAFETY GUIDE</p>
              <h2>{activeSection.heading}</h2>
            </div>
          </div>
          <p className="simatu-safety-page__summary">{activeSection.summary}</p>
          <ol className="simatu-safety-page__steps">
            {activeSection.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </section>

        <section className="simatu-safety-page__boundary" aria-label="Important information">
          <FaInfoCircle aria-hidden="true" />
          <p>These guidelines are general information, not a safety guarantee or a substitute for emergency assistance, professional advice or checks required for a particular service. Provider information and documents should not be treated as independently verified unless Simatu clearly states exactly what was checked.</p>
        </section>
      </div>
    </DiscoveryPageShell>
  );
}
