import handler from '../netlify/functions/provider-discovery.mjs';
import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

export default withVercelRequest(handler);
