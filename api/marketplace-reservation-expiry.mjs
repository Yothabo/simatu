import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';
import handler from '../server/functions/marketplace-reservation-expiry.mjs';

export default withVercelRequest(handler);
