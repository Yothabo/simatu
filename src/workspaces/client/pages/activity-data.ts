export type ActivityType = 'services' | 'bookings' | 'requests';

export interface ActivityRecord {
  id: string;
  type: Exclude<ActivityType, 'services'>;
  title: string;
  detail: string;
  time: string;
  status: string;
}

export const ACTIVITY_SECTIONS: Record<ActivityType, { title: string; description: string }> = {
  services: { title: 'Recently viewed services', description: 'Services you have opened on the Moodboard.' },
  bookings: { title: 'Bookings', description: 'Updates about your appointments and bookings.' },
  requests: { title: 'Service requests', description: 'Requests you have sent to service providers.' },
};

// UI-only preview records. Replace with account-scoped API data before launch.
export const PREVIEW_ACTIVITY: ActivityRecord[] = [
  { id: 'booking-01', type: 'bookings', title: 'Home cleaning', detail: 'Booking request sent to a service provider.', time: 'Today · 09:40', status: 'Awaiting response' },
  { id: 'booking-02', type: 'bookings', title: 'Make-up appointment', detail: 'The provider confirmed your appointment.', time: 'Yesterday · 14:15', status: 'Confirmed' },
  { id: 'booking-03', type: 'bookings', title: 'Braiding appointment', detail: 'You requested a new appointment time.', time: 'Tue · 11:30', status: 'Reschedule pending' },
  { id: 'booking-04', type: 'bookings', title: 'Garden maintenance', detail: 'Your booking has been completed.', time: 'Mon · 08:20', status: 'Completed' },
  { id: 'booking-05', type: 'bookings', title: 'Plumbing inspection', detail: 'The provider accepted your booking.', time: 'Sun · 16:05', status: 'Confirmed' },
  { id: 'booking-06', type: 'bookings', title: 'Photography session', detail: 'You cancelled this appointment.', time: 'Fri · 13:10', status: 'Cancelled' },
  { id: 'booking-07', type: 'bookings', title: 'Home painting', detail: 'Waiting for the provider to confirm.', time: 'Thu · 10:00', status: 'Awaiting response' },
  { id: 'booking-08', type: 'bookings', title: 'Car wash', detail: 'Your appointment is coming up.', time: 'Wed · 07:45', status: 'Upcoming' },
  { id: 'request-01', type: 'requests', title: 'Plumbing repair', detail: 'Your request is ready for provider replies.', time: 'Today · 07:50', status: 'Sent' },
  { id: 'request-02', type: 'requests', title: 'Custom traditional outfit', detail: 'You submitted the details for a commissioned outfit.', time: 'Yesterday · 11:05', status: 'Sent' },
  { id: 'request-03', type: 'requests', title: 'Office cleaning', detail: 'A provider has responded to your request.', time: 'Tue · 09:25', status: 'Provider replied' },
  { id: 'request-04', type: 'requests', title: 'Fence repair', detail: 'Your request is waiting for provider replies.', time: 'Mon · 13:45', status: 'Awaiting replies' },
  { id: 'request-05', type: 'requests', title: 'Wedding photography', detail: 'You added more details to your request.', time: 'Sun · 12:00', status: 'Updated' },
  { id: 'request-06', type: 'requests', title: 'Dress alterations', detail: 'A provider has been assigned to your request.', time: 'Fri · 10:35', status: 'Provider assigned' },
  { id: 'request-07', type: 'requests', title: 'Roof inspection', detail: 'Your request was closed.', time: 'Thu · 08:15', status: 'Closed' },
  { id: 'request-08', type: 'requests', title: 'Deep cleaning', detail: 'You sent a new service request.', time: 'Wed · 16:40', status: 'Sent' },
];
