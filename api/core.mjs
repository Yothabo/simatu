import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';

const handlers = {
  'activity': () => import('../server/functions/activity.mjs'),
  'admins': () => import('../server/functions/admins.mjs'),
  'business-center': () => import('../server/functions/business-center.mjs'),
  'customer-account': () => import('../server/functions/customer-account.mjs'),
  'marketplace-reservation-expiry': () => import('../server/functions/marketplace-reservation-expiry.mjs'),
  'intelligence-events': () => import('../server/functions/intelligence-events.mjs'),
  'marketplace-intelligence-outbox': () => import('../server/functions/marketplace-intelligence-outbox.mjs'),
};

async function dispatch(request) {
  const incomingUrl = new URL(request.url);
  const route = incomingUrl.searchParams.get('__simatu_route');
  if (!route) return Response.json({ error: 'API route is missing.' }, { status: 400 });

  incomingUrl.searchParams.delete('__simatu_route');
  incomingUrl.pathname = `/api/${route}`;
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
  return module.default(new Request(incomingUrl, init));
}

export default withVercelRequest(dispatch);
