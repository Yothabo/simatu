import React, { useState } from 'react';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './SafetyServicesPage.css';

const SAFETY_SECTIONS = [
  {
    id: 'choosing-provider',
    title: 'Choosing a provider',
    heading: 'Know who you are booking',
    summary: 'Take time to understand who is offering the service, what experience they claim to have and whether their offer matches what you need.',
    steps: [
      'Read the provider profile and the full service description. Look for specific, consistent information about the work, experience, service area and terms.',
      'Ask questions when details are missing, unclear or inconsistent. A genuine provider should be willing to explain the service before you commit.',
      'Ask who will actually perform the work. Confirm whether assistants, employees or subcontractors may attend and who is responsible for them.',
      'For work that is regulated or requires specialist competence, ask which qualifications, registrations, licences or permits apply. Verify these directly with the relevant issuing body where possible.',
      'Treat photographs, testimonials, badges and profile statements as information to consider, not proof of identity, skill or a guaranteed result unless the specific verification is clearly explained.',
      'Be cautious of pressure to decide immediately, unusually low prices with no clear explanation, requests to move the conversation to unfamiliar channels, or refusal to provide basic service details.',
      'Compare providers on suitability, clarity and the details of the proposed service rather than relying on a profile image or a single review.',
    ],
  },
  {
    id: 'before-booking',
    title: 'Before booking',
    heading: 'Ask the questions that matter',
    summary: 'A little preparation can reveal important details and help you decide whether the service and provider are suitable before an appointment is made.',
    steps: [
      'Explain what you need, where the service will take place and any relevant conditions that may affect the work.',
      'Ask what the provider needs from you before the appointment, including access, preparation, materials, measurements or information.',
      'Confirm the expected duration, earliest arrival and likely completion time. Ask how delays or changes will be communicated.',
      'Ask whether the provider has suitable tools, equipment and protective measures for the work. Do not assume specialist equipment or safety procedures are included.',
      'Discuss foreseeable risks, disruption, noise, dust, chemicals, pets, access restrictions or other practical considerations before confirming.',
      'If the service involves health, personal care, children, older people or anyone who may need additional support, clarify the provider’s relevant experience, boundaries and safeguarding arrangements.',
      'Do not share sensitive documents or personal information unless it is genuinely needed for the service. Ask why it is required and how it will be handled.',
    ],
  },
  {
    id: 'agreeing-service',
    title: 'Agreeing the service',
    heading: 'Set expectations before work begins',
    summary: 'Make sure both sides have the same written understanding of the work, the price, the timing and what happens if the plan changes.',
    steps: [
      'Describe the requested work clearly and confirm exactly what is included, what is excluded and what the finished result should look like.',
      'Agree the total price or how it will be calculated. Identify call-out fees, labour, materials, travel, taxes and any other possible charges.',
      'Confirm who supplies materials and equipment, who is responsible for their quality, and how additional materials or unexpected work will be approved.',
      'Agree the service date, arrival window, location, estimated duration and the contact method to use if either party is delayed.',
      'Discuss deposits, staged payments, cancellation terms, rescheduling, refunds and any conditions that apply if the work cannot be completed.',
      'Ask the provider to explain how unexpected problems, additional costs, damage or work outside the original scope will be handled. Agree that changes require approval before proceeding.',
      'Keep the agreement in the conversation or another written record. Do not rely only on a verbal promise for important details.',
      'Before work starts, review any final changes and make sure you still understand and accept the updated arrangement.',
    ],
  },
  {
    id: 'payments',
    title: 'Payments',
    heading: 'Pay with a clear record',
    summary: 'Understand what each payment covers, who receives it and what evidence you will have if you need to query a charge later.',
    steps: [
      'Confirm the amount, currency, payment deadline and purpose before paying. Ask for a breakdown if the total is unclear.',
      'Understand whether a payment is a booking deposit, call-out fee, materials payment, milestone payment or final balance.',
      'Check the recipient and payment details independently. Be especially cautious if bank details change unexpectedly or a request arrives from a new number or account.',
      'Do not pay an unexpected extra charge until the reason, amount and effect on the original agreement have been explained and accepted.',
      'Use a payment method you understand and can document. Avoid sending money to an unrelated third party without a clear, independently confirmed reason.',
      'Keep proof of payment, invoices, receipts and written confirmation of what the payment was for.',
      'Do not share your banking password, PIN, one-time password, card security code or remote access to your device with a provider or anyone claiming to assist with payment.',
      'If you believe you have paid the wrong recipient or have been defrauded, contact your bank or payment provider promptly through its official channel.',
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy and information',
    heading: 'Share only what the service needs',
    summary: 'Personal details, photographs, access information and conversations should be handled carefully before, during and after a service.',
    steps: [
      'Share only information that is relevant to arranging or completing the service. Avoid sending identity documents, financial information or unrelated personal details.',
      'Before sharing photographs or videos of your home, family, belongings or workplace, check what is visible in the background and remove details that are not needed.',
      'Do not share passwords, PINs, one-time codes, banking credentials or private account access. A provider should not need them to perform an ordinary service.',
      'Clarify why a provider needs access to a property, device, account or document, what they will do with that access and when it will end.',
      'Agree whether photographs or recordings may be taken during the work, what they may show and whether they may be used in a portfolio or promotional material.',
      'Avoid posting private contact details, addresses, access codes or sensitive conversation screenshots publicly.',
      'If you receive an unexpected request for personal information, pause and verify who is asking and why before responding.',
      'Keep communication and records that relate to the service, but store them securely and avoid retaining unnecessary sensitive information.',
    ],
  },
  {
    id: 'appointment',
    title: 'Meeting in person',
    heading: 'Keep control of the appointment',
    summary: 'Whether you are visiting a provider or inviting someone to your property, make arrangements that allow you to verify the appointment and feel comfortable.',
    steps: [
      'Confirm the appointment address, time, contact number and the name of the person you expect to meet.',
      'Check that the person who arrives matches the details agreed with you. If someone else arrives, verify the change with the provider before allowing the appointment to continue.',
      'Tell someone you trust where you are going or who is expected at your property, particularly for a first appointment or an unfamiliar location.',
      'Where practical, arrange a first meeting in a suitable public place if the service does not require a visit to a private property.',
      'Keep your phone accessible and make sure you have a way to leave or end the appointment if you become uncomfortable.',
      'Do not feel obliged to allow entry, disclose private information or continue a conversation because someone has already travelled to meet you.',
      'If the person, location, requested work or payment arrangement differs materially from what was agreed, pause and clarify before proceeding.',
      'For services involving physical contact or personal care, discuss consent, boundaries, privacy and the right to stop before the service begins.',
    ],
  },
  {
    id: 'home-and-property',
    title: 'Services at your property',
    heading: 'Prepare your space and protect your home',
    summary: 'When a provider works at your home or workplace, agree access and supervision arrangements before they arrive.',
    steps: [
      'Confirm which rooms, areas, facilities or equipment the provider needs to access, and keep access limited to what the work requires.',
      'Secure valuables, personal documents, medication, keys and items that are unrelated to the service.',
      'Keep children and pets away from tools, work areas, chemicals and other hazards. Arrange appropriate supervision where needed.',
      'Ask the provider to explain any hazards, protective equipment, ventilation requirements or temporary restrictions before work starts.',
      'Do not allow unsafe work to continue. Stop and discuss exposed wiring, unprotected openings, unsafe ladders, chemical misuse or other obvious hazards.',
      'Agree how keys, access cards, alarm codes and other entry methods will be managed. Avoid sharing permanent access credentials where a temporary arrangement is possible.',
      'Walk through the completed work when practical. Note any damage, incomplete tasks or concerns and communicate them clearly.',
      'Before the provider leaves, confirm that keys and access devices are returned, temporary codes are changed where appropriate, and the work area is left in the agreed condition.',
    ],
  },
  {
    id: 'concerns',
    title: 'When something feels wrong',
    heading: 'You can stop and reassess',
    summary: 'You do not have to continue with an appointment or arrangement that makes you feel unsafe, pressured or misled. Your immediate safety comes first.',
    steps: [
      'If you feel uncomfortable, you can pause the conversation, decline a request, end the appointment or refuse access to your property.',
      'If it is safe to do so, stop the service and move to a place where you feel secure. Do not confront someone if doing so could increase the danger.',
      'For threats, violence, suspected crime or immediate danger, move away and contact the appropriate emergency service or authority directly. Do not wait for Simatu to respond.',
      'If money or payment details may be at risk, contact your bank or payment provider promptly using its official contact channel.',
      'Keep relevant messages, receipts, invoices, photographs and other records if it is safe and lawful to do so. Do not put yourself at risk to collect evidence.',
      'Write down what happened while the details are fresh, including dates, agreed work, payments and the steps already taken.',
      'Raise service-quality, conduct or payment concerns through the appropriate available channel and provide factual details. Do not publish private information or make threats.',
      'If you believe a crime has occurred, report it to the relevant authorities. A platform complaint does not replace a police report or other formal process.',
    ],
  },
  {
    id: 'after-service',
    title: 'After the service',
    heading: 'Close out the work properly',
    summary: 'A clear close-out helps both sides understand what was completed and what still needs attention.',
    steps: [
      'Review the completed work against what was agreed. Identify anything incomplete, damaged or different from the expected result.',
      'Raise concerns promptly and describe the issue clearly, including what outcome or correction you are requesting.',
      'Confirm any agreed follow-up visit, repair, replacement, outstanding task or revised completion date in writing.',
      'Pay the remaining balance only in line with the agreed terms and after checking any outstanding questions about the work or invoice.',
      'Keep the final invoice, receipts, warranties, instructions and relevant communication in a safe place.',
      'If you leave a review, make it honest, specific and based on your own experience. Do not include private details about the provider or other people.',
      'If the service involved keys, access codes, devices or accounts, make sure temporary access is ended and any agreed handover is complete.',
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
        <article className="simatu-safety-page__topic" aria-live="polite" aria-atomic="true">
          <header className="simatu-safety-page__topic-heading">
            <h2>{activeSection.heading}</h2>
            <p>{activeSection.summary}</p>
          </header>
          <ul className="simatu-safety-page__steps">
            {activeSection.steps.map((step) => <li key={step}>{step}</li>)}
          </ul>
        </article>

        <p className="simatu-safety-page__boundary">These guidelines are general information, not a safety guarantee or a substitute for emergency assistance, professional advice or checks required for a particular service. Provider information and documents should not be treated as independently verified unless Simatu clearly states exactly what was checked. For immediate danger, contact local emergency services directly.</p>
      </div>
    </DiscoveryPageShell>
  );
}
