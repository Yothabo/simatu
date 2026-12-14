import handler from '../netlify/functions/marketplace-customers.mjs';
import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

export default withVercelRequest(handler);
