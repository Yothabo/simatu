import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

const handlers = {
  'marketplace-businesses': () => import('../netlify/functions/marketplace-businesses.mjs'),
  'marketplace-categories': () => import('../netlify/functions/marketplace-categories.mjs'),
  'marketplace-products': () => import('../netlify/functions/marketplace-products.mjs'),
  'marketplace-subcategories': () => import('../netlify/functions/marketplace-subcategories.mjs'),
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
