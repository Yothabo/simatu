import handler from '../netlify/functions/admin-provider-category-reviews.mjs';
import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

export default withVercelRequest(handler);
