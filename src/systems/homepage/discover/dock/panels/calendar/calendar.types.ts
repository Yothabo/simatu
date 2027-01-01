export type CalendarNotification = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
};

export type CalendarEntry = {
  id: string;
  type: 'personal_plan' | 'provider_booking';
  title: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  timezone: string;
  reminderMinutesBefore: number | null;
  status: string;
  sourceBookingId: string | null;
  providerName: string | null;
  serviceName: string | null;
  bookedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
