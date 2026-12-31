import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';
import calendar from '../server/functions/calendar.mjs';

export default withVercelRequest(calendar);
