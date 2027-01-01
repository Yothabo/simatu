import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';
import discoveryProviders from '../server/functions/discovery-providers.mjs';

export default withVercelRequest(discoveryProviders);
