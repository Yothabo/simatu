/**
 * Fictional UI fixture for evaluating the information clients need to choose a service.
 * Do not treat these values as verified provider or business records.
 */
export const SAMPLE_PROVIDER_PROFILE = {
  id: 'cleaning',
  displayName: 'Lerato Cleaning Services',
  tagline: 'Home cleaning, agreed around your space and schedule.',
  location: 'Randburg, Johannesburg',
  serviceRadius: 'Randburg and nearby suburbs',
  experienceYears: 7,
  responseTime: 'Usually replies within 1 hour',
  availability: 'Monday–Saturday, 08:00–17:00',
  services: [
    { id: 'home-cleaning', title: 'Home cleaning', description: 'Routine cleaning for kitchens, bathrooms and living spaces.', price: 'From R350' },
    { id: 'deep-cleaning', title: 'Deep cleaning', description: 'A more detailed clean for spaces that need extra attention.', price: 'From R750' },
    { id: 'move-cleaning', title: 'Move-in / move-out cleaning', description: 'Cleaning before moving in or handing over a property.', price: 'From R950' },
  ],
  portfolio: [
    { id: 'home', title: 'Home cleaning', detail: 'Kitchen and living areas' },
    { id: 'deep', title: 'Deep cleaning', detail: 'Bathroom and tiled surfaces' },
    { id: 'move', title: 'Move-out cleaning', detail: 'Property handover preparation' },
  ],
  bookingNote: 'The final price is confirmed after discussing the property size and the work required.',
} as const;
