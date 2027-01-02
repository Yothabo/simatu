/**
 * Deliberately fictional provider data for profile UI exploration.
 * This is not a verified provider record and must not be treated as production data.
 */
export const SAMPLE_PROVIDER_PROFILE = {
  id: 'cleaning',
  displayName: 'Lerato Cleaning Services',
  ownerName: 'Lerato Mokoena',
  tagline: 'Thoughtful home and workspace cleaning, planned around your day.',
  location: 'Randburg, Johannesburg',
  serviceRadius: 'Up to 20 km from Randburg',
  experienceYears: 7,
  completedBookings: 186,
  rating: 4.9,
  reviewCount: 42,
  profileVerification: 'Not yet verified in this sample',
  languages: ['English', 'isiZulu', 'Sesotho'],
  responseTime: 'Usually responds within 1 hour',
  availability: 'Monday–Saturday · 08:00–17:00',
  startingPrice: 'From R350 per visit',
  pricingNote: 'Final quotes depend on property size, condition and the agreed scope.',
  about: 'I run a small, hands-on cleaning service focused on dependable home and small-office care. I discuss the work before confirming a booking, bring the agreed cleaning equipment, and leave clients with a clear summary of what was completed.',
  approach: [
    'Discuss the space, priorities and any delicate surfaces before confirming.',
    'Agree the rooms, tasks, supplies and estimated duration in writing.',
    'Confirm the appointment and arrival window before the visit.',
    'Walk through the completed work and note any follow-up items.',
  ],
  serviceAreas: ['Randburg', 'Northcliff', 'Rosebank', 'Parkhurst', 'Fourways', 'Sandton'],
  services: [
    { id: 'home-cleaning', title: 'Home cleaning', description: 'Routine cleaning for living spaces, kitchens and bathrooms.', price: 'From R350', duration: '2–4 hours' },
    { id: 'deep-cleaning', title: 'Deep cleaning', description: 'A detailed clean for spaces that need extra attention.', price: 'From R750', duration: '4–7 hours' },
    { id: 'move-cleaning', title: 'Move-in & move-out', description: 'Cleaning support before moving in or handing a property over.', price: 'From R950', duration: '5–8 hours' },
    { id: 'office-cleaning', title: 'Small office cleaning', description: 'Cleaning for small offices and shared workspaces.', price: 'Quoted after assessment', duration: 'By arrangement' },
  ],
  workExamples: [
    { title: 'Two-bedroom apartment refresh', service: 'Home cleaning', detail: 'Kitchen, bathrooms, floors and living areas · Randburg' },
    { title: 'Move-out preparation', service: 'Move-in & move-out', detail: 'Full-property clean and handover checklist · Rosebank' },
    { title: 'Weekly small-office care', service: 'Small office cleaning', detail: 'Shared workspace and kitchenette · Sandton' },
  ],
  reviews: [
    { author: 'K. Dlamini', date: 'October 2026', service: 'Home cleaning', rating: '5.0', quote: 'The scope was clear before the visit and the team worked carefully through the agreed rooms.' },
    { author: 'M. Jacobs', date: 'September 2026', service: 'Move-in & move-out', rating: '4.8', quote: 'Good communication and a thorough handover. We agreed the extra work before it was started.' },
    { author: 'S. Naidoo', date: 'August 2026', service: 'Small office cleaning', rating: '5.0', quote: 'Reliable scheduling and a tidy finish. The service details were easy to understand.' },
  ],
  credentials: [
    { title: 'Cleaning operations short course', issuer: 'Fictional Skills Academy', detail: 'Provider-stated · certificate details not verified' },
    { title: 'Basic first aid', issuer: 'Fictional Community Training Centre', detail: 'Provider-stated · certificate details not verified' },
  ],
  policies: [
    { title: 'Booking deposit', detail: 'A 20% deposit is requested to reserve a confirmed appointment.' },
    { title: 'Rescheduling', detail: 'Please give at least 24 hours’ notice where possible.' },
    { title: 'Supplies', detail: 'Standard cleaning supplies are included. Special products are discussed before the visit.' },
    { title: 'Property access', detail: 'Access arrangements and any keys or codes are agreed privately before the appointment.' },
  ],
  profileNote: 'All details on this sample profile are fictional and are included to explore the information clients need before booking.',
} as const;
