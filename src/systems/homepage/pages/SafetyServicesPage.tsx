import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaArrowLeft,
  FaExclamationTriangle,
  FaShieldAlt,
  FaClipboardCheck,
  FaMapMarkerAlt,
  FaUserCheck,
  FaComments,
  FaInfoCircle,
} from 'react-icons/fa';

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
  const navigate = useNavigate();

  return (
    <main className="safety-services-page">
      <header className="safety-services-header">
        <button type="button" className="safety-services-back" onClick={() => navigate('/')} aria-label="Back to Moodboard">
          <FaArrowLeft aria-hidden="true" />
        </button>
        <span className="safety-services-brand">SIMATU</span>
        <span className="safety-services-header-label">Safety Services</span>
      </header>

      <div className="safety-services-content">
        <section className="safety-services-hero" aria-labelledby="safety-services-title">
          <span className="safety-services-hero-icon"><FaShieldAlt aria-hidden="true" /></span>
          <p className="safety-services-eyebrow">YOUR SAFETY COMES FIRST</p>
          <h1 id="safety-services-title">Make informed choices. Stay safe.</h1>
          <p className="safety-services-intro">
            Practical guidance for choosing a service provider, agreeing on work and meeting in person.
            Take your time, ask questions and only proceed when you feel comfortable.
          </p>
        </section>

        <section className="safety-services-emergency" aria-labelledby="safety-emergency-title">
          <span className="safety-services-alert-icon"><FaExclamationTriangle aria-hidden="true" /></span>
          <div>
            <h2 id="safety-emergency-title">In immediate danger?</h2>
            <p>
              Move to a safe place and contact local emergency services or the police directly.
              Do not wait for a response from Simatu. Simatu is not an emergency-response service.
            </p>
          </div>
        </section>

        <section className="safety-services-guides" aria-label="Service safety guidance">
          {SAFETY_SECTIONS.map(({ icon: Icon, title, items }, index) => (
            <article className="safety-services-card" key={title}>
              <div className="safety-services-card-heading">
                <span className="safety-services-card-icon"><Icon aria-hidden="true" /></span>
                <div>
                  <span className="safety-services-step">0{index + 1}</span>
                  <h2>{title}</h2>
                </div>
              </div>
              <ul>
                {items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </article>
          ))}
        </section>

        <section className="safety-services-concerns" aria-labelledby="safety-concerns-title">
          <span className="safety-services-concerns-icon"><FaComments aria-hidden="true" /></span>
          <div>
            <h2 id="safety-concerns-title">Something does not feel right?</h2>
            <p>
              Take the concern seriously. Stop the interaction if it is safe to do so, move away from
              immediate risk and contact the appropriate emergency service or law-enforcement authority
              where necessary. Keep relevant messages or records if doing so is safe.
            </p>
          </div>
        </section>

        <section className="safety-services-boundary" aria-label="Important information">
          <FaInfoCircle aria-hidden="true" />
          <p>
            These guidelines are general information, not a safety guarantee or a substitute for
            emergency assistance, professional advice or the checks required for a particular service.
            Provider information and documents should not be treated as independently verified unless
            Simatu clearly states exactly what was checked.
          </p>
        </section>
      </div>

      <style>{`
        .safety-services-page{--ss-surface:var(--hp-color-surface,var(--hp-color-background));--ss-border:var(--hp-color-border);display:flex;flex-direction:column;width:100%;height:100%;min-height:100dvh;overflow-y:auto;background:var(--hp-color-background);color:var(--hp-color-text);font-family:var(--hp-font-family);scrollbar-gutter:stable}
        .safety-services-header{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:14px;min-height:66px;padding:10px clamp(18px,4vw,42px);border-bottom:1px solid var(--ss-border);background:color-mix(in srgb,var(--hp-color-background) 92%,transparent);backdrop-filter:blur(18px)}
        .safety-services-back{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;border:1px solid var(--ss-border);border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}
        .safety-services-back svg{width:15px;height:15px}
        .safety-services-brand{font-size:var(--hp-font-size-xs);font-weight:800;letter-spacing:.16em}
        .safety-services-header-label{margin-left:auto;color:var(--hp-color-text-muted,var(--hp-color-text));font-size:var(--hp-font-size-sm);font-weight:600}
        .safety-services-content{width:min(100% - 36px,820px);margin:0 auto;padding:clamp(30px,6vw,62px) 0 56px}
        .safety-services-hero{max-width:680px;margin:0 auto 30px;text-align:center}
        .safety-services-hero-icon{display:grid;place-items:center;width:58px;height:58px;margin:0 auto 20px;border:1px solid var(--ss-border);border-radius:19px;background:var(--ss-surface);color:var(--hp-color-accent,var(--hp-color-text))}
        .safety-services-hero-icon svg{width:25px;height:25px}
        .safety-services-eyebrow{margin:0 0 12px;color:var(--hp-color-text-muted,var(--hp-color-text));font-size:var(--hp-font-size-xs);font-weight:800;letter-spacing:.17em}
        .safety-services-hero h1{max-width:620px;margin:0 auto;color:var(--hp-color-text);font-size:clamp(30px,5.6vw,48px);font-weight:750;line-height:1.06;letter-spacing:-.045em}
        .safety-services-intro{max-width:590px;margin:17px auto 0;color:var(--hp-color-text-muted,var(--hp-color-text));font-size:var(--hp-font-size-base);line-height:1.75}
        .safety-services-emergency{display:flex;gap:16px;align-items:flex-start;margin:0 0 18px;padding:20px;border:1px solid color-mix(in srgb,#d97757 40%,var(--ss-border));border-radius:18px;background:color-mix(in srgb,#d97757 8%,var(--ss-surface))}
        .safety-services-alert-icon{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;border-radius:12px;background:color-mix(in srgb,#d97757 17%,transparent);color:#d97757}
        .safety-services-alert-icon svg{width:17px;height:17px}
        .safety-services-emergency h2,.safety-services-concerns h2{margin:0 0 6px;font-size:var(--hp-font-size-base);font-weight:750;letter-spacing:-.015em}
        .safety-services-emergency p,.safety-services-concerns p{margin:0;color:var(--hp-color-text-muted,var(--hp-color-text));font-size:var(--hp-font-size-sm);line-height:1.7}
        .safety-services-guides{display:grid;grid-template-columns:1fr;gap:12px}
        .safety-services-card{padding:20px;border:1px solid var(--ss-border);border-radius:18px;background:var(--ss-surface)}
        .safety-services-card-heading{display:flex;align-items:center;gap:13px}
        .safety-services-card-icon{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;border-radius:13px;background:color-mix(in srgb,var(--hp-color-accent,var(--hp-color-text)) 10%,transparent);color:var(--hp-color-accent,var(--hp-color-text))}
        .safety-services-card-icon svg{width:17px;height:17px}
        .safety-services-step{display:block;margin-bottom:3px;color:var(--hp-color-text-muted,var(--hp-color-text));font-size:var(--hp-font-size-xs);font-weight:800;letter-spacing:.13em}
        .safety-services-card h2{margin:0;font-size:16px;font-weight:750;letter-spacing:-.015em}
        .safety-services-card ul{display:grid;gap:10px;margin:17px 0 0;padding:0 0 0 17px;color:var(--hp-color-text-muted,var(--hp-color-text));font-size:var(--hp-font-size-sm);line-height:1.65}
        .safety-services-card li{padding-left:3px}
        .safety-services-card li::marker{color:var(--hp-color-accent,var(--hp-color-text))}
        .safety-services-concerns{display:flex;gap:15px;align-items:flex-start;margin-top:18px;padding:20px;border:1px solid var(--ss-border);border-radius:18px;background:var(--ss-surface)}
        .safety-services-concerns-icon{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;border-radius:12px;background:color-mix(in srgb,var(--hp-color-accent,var(--hp-color-text)) 10%,transparent);color:var(--hp-color-accent,var(--hp-color-text))}
        .safety-services-concerns-icon svg{width:17px;height:17px}
        .safety-services-boundary{display:flex;gap:11px;align-items:flex-start;margin-top:18px;padding:0 3px;color:var(--hp-color-text-muted,var(--hp-color-text))}
        .safety-services-boundary svg{flex:0 0 15px;width:15px;height:15px;margin-top:3px}
        .safety-services-boundary p{margin:0;font-size:var(--hp-font-size-xs);line-height:1.7}
        @media(min-width:680px){.safety-services-guides{grid-template-columns:repeat(2,minmax(0,1fr))}.safety-services-card:first-child{grid-column:1/-1}.safety-services-card:first-child ul{grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.safety-services-card:not(:first-child){min-height:220px}}
        @media(max-width:480px){.safety-services-header{min-height:58px}.safety-services-content{width:calc(100% - 28px);padding-top:30px}.safety-services-emergency,.safety-services-card,.safety-services-concerns{padding:16px}.safety-services-card h2{font-size:var(--hp-font-size-base)}}
        @media(prefers-reduced-motion:reduce){.safety-services-page *{scroll-behavior:auto!important;transition:none!important}}
      `}</style>
    </main>
  );
}
