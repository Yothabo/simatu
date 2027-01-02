import React from 'react';
import {
  FaExclamationTriangle, FaShieldAlt, FaClipboardCheck, FaMapMarkerAlt,
  FaUserCheck, FaComments, FaInfoCircle,
} from 'react-icons/fa';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './SafetyServicesPage.css';

const SAFETY_SECTIONS = [
  {
    icon: FaUserCheck,
    title: 'Know who you are meeting',
    items: [
      'Check the provider’s name, profile details and service information before agreeing to meet.',
      'Ask who will carry out the work and whether anyone else will attend.',
      'For regulated work, ask about the relevant qualifications, registration or licence.',
    ],
  },
  {
    icon: FaClipboardCheck,
    title: 'Agree on the service first',
    items: [
      'Confirm what is included, what is excluded and what the provider will deliver.',
      'Agree on the price, any call-out or materials charges, timing and service location.',
      'Read cancellation and deposit terms before paying anyone. Confirm who receives the money.',
    ],
  },
  {
    icon: FaMapMarkerAlt,
    title: 'When meeting in person',
    items: [
      'Make sure the person who arrives matches the details agreed with you.',
      'Consider telling someone you trust where you are going or who is visiting.',
      'Do not proceed if the situation, identity or requested work differs materially from what was agreed.',
    ],
  },
];

export default function SafetyServicesPage() {
  const { goBack } = usePageNavigation('/');
  const hero = DISCOVERY_MARKETS.find((item) => item.id === 'home-property') || DISCOVERY_MARKETS[0];

  return (
    <DiscoveryPageShell title="Safety Services" heroImage={hero.image} heroAlt={hero.alt} onBack={goBack} backLabel="Back to previous page">
      <div className="simatu-safety-page">
        <section className="simatu-safety-page__intro">
          <span className="simatu-safety-page__intro-icon"><FaShieldAlt aria-hidden="true" /></span>
          <p>Practical guidance for choosing a service provider, agreeing on work and meeting in person. Take your time, ask questions and only proceed when you feel comfortable.</p>
        </section>

        <section className="simatu-safety-page__emergency" aria-labelledby="safety-emergency-title">
          <span className="simatu-safety-page__alert-icon"><FaExclamationTriangle aria-hidden="true" /></span>
          <div>
            <h2 id="safety-emergency-title">In immediate danger?</h2>
            <p>Move to a safe place and contact local emergency services or the police directly. Do not wait for a response from Simatu. Simatu is not an emergency-response service.</p>
          </div>
        </section>

        <section className="simatu-safety-page__guides" aria-label="Service safety guidance">
          {SAFETY_SECTIONS.map(({ icon: Icon, title, items }) => (
            <article className="simatu-safety-page__guide" key={title}>
              <div className="simatu-safety-page__guide-heading">
                <span><Icon aria-hidden="true" /></span>
                <h2>{title}</h2>
              </div>
              <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>
          ))}
        </section>

        <section className="simatu-safety-page__concerns">
          <span><FaComments aria-hidden="true" /></span>
          <div>
            <h2>Something does not feel right?</h2>
            <p>Take the concern seriously. Stop the interaction if it is safe to do so, move away from immediate risk and contact the appropriate emergency service or law-enforcement authority where necessary. Keep relevant messages or records if doing so is safe.</p>
          </div>
        </section>

        <section className="simatu-safety-page__boundary" aria-label="Important information">
          <FaInfoCircle aria-hidden="true" />
          <p>These guidelines are general information, not a safety guarantee or a substitute for emergency assistance, professional advice or the checks required for a particular service. Provider information and documents should not be treated as independently verified unless Simatu clearly states exactly what was checked.</p>
        </section>
      </div>
    </DiscoveryPageShell>
  );
}
