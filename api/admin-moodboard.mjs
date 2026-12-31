import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';

const handlers = {
  'moodboard-taxonomy': () => import('../server/functions/moodboard-taxonomy.mjs'),
  'admin-moodboard-media': () => import('../server/functions/admin-moodboard-media.mjs'),
  'admin-moodboard-taxonomy': () => import('../server/functions/admin-moodboard-taxonomy.mjs'),
};

async function dispatch(request) {
  const incomingUrl = new URL(request.url);
  const route = incomingUrl.searchParams.get('__simatu_route');
  if (!route) return Response.json({ error: 'API route is missing.' }, { status: 400 });
  incomingUrl.searchParams.delete('__simatu_route');
  incomingUrl.pathname = `/api/${route}`;
  const handler = handlers[route];
  if (!handler) return Response.json({ error: 'API route not found.' }, { status: 404 });
  const method = request.method.toUpperCase();
  const init = { method, headers: request.headers };
  if (method !== 'GET' && method !== 'HEAD' && request.body) {
    init.body = request.body;
    init.duplex = 'half';
  }
  return (await handler()).default(new Request(incomingUrl, init));
}

export default withVercelRequest(dispatch);
