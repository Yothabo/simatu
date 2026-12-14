import handler from '../netlify/functions/marketplace-discovery-tiles.mjs';
import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

export default withVercelRequest(handler);
