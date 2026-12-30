import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';

const handlers = {
  'provider-category-participation': () => import('../server/functions/provider-category-participation.mjs'),
  'provider-commission': () => import('../server/functions/provider-commission.mjs'),
  'provider-delivery-config': () => import('../server/functions/provider-delivery-config.mjs'),
  'provider-discovery': () => import('../server/functions/provider-discovery.mjs'),
  'provider-profile': () => import('../server/functions/provider-profile.mjs'),
  'provider-service-media': () => import('../server/functions/provider-service-media.mjs'),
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
