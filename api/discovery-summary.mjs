import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';
import discoverySummary from '../server/functions/discovery-summary.mjs';

export default withVercelRequest(discoverySummary);
