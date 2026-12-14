import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

const handlers = {
  'marketplace-category-assignments': () => import('../netlify/functions/marketplace-category-assignments.mjs'),
  'marketplace-customers': () => import('../netlify/functions/marketplace-customers.mjs'),
  'marketplace-inventory': () => import('../netlify/functions/marketplace-inventory.mjs'),
  'marketplace-orders': () => import('../netlify/functions/marketplace-orders.mjs'),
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
