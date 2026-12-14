import handler from '../netlify/functions/admin-store-marketplace-taxonomy.mjs';
import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

export default withVercelRequest(handler);
