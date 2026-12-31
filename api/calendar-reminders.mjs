import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';
import calendarReminders from '../server/functions/calendar-reminders.mjs';

export default withVercelRequest(calendarReminders);
