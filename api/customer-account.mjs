import handler from '../netlify/functions/customer-account.mjs';
import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

export default withVercelRequest(handler);
