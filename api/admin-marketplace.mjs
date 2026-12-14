import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

const handlers = {
  'admin-marketplace-discovery-intelligence': () => import('../netlify/functions/admin-marketplace-discovery-intelligence.mjs'),
  'admin-marketplace-discovery-tiles': () => import('../netlify/functions/admin-marketplace-discovery-tiles.mjs'),
  'admin-marketplace-media-audit': () => import('../netlify/functions/admin-marketplace-media-audit.mjs'),
  'admin-marketplace-media': () => import('../netlify/functions/admin-marketplace-media.mjs'),
  'admin-marketplace-taxonomy': () => import('../netlify/functions/admin-marketplace-taxonomy.mjs'),
  'admin-store-marketplace-taxonomy': () => import('../netlify/functions/admin-store-marketplace-taxonomy.mjs'),
};

async function dispatch(request) {
  const incomingUrl = new URL(request.url);
  const route = incomingUrl.searchParams.get('__simatu_route');
  if (!route) return Response.json({ error: 'API route is missing.' }, { status: 400 });

  incomingUrl.searchParams.delete('__simatu_route');
  incomingUrl.pathname = `/api/${route.replace(/^\\/+/, '')}`;
  const method = request.method.toUpperCase();
  const init = { method, headers: request.headers };
  if (method !== 'GET' && method !== 'HEAD' && request.body) {
    init.body = request.body;
    init.duplex = 'half';
  }

  const handlerName = route.split('/')[0];
  const loadHandler = handlers[handlerName];
  if (!loadHandler) return Response.json({ error: 'API route not found.' }, { status: 404 });

  const module = await loadHandler();
  const forwardedRequest = new Request(incomingUrl, init);
  return module.default(forwardedRequest);
}

export default withVercelRequest(dispatch);
