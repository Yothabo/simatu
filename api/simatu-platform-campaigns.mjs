import handler from '../netlify/functions/simatu-platform-campaigns.mjs';
import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

export default withVercelRequest(handler);
