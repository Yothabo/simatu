import { withVercelRequest } from '../vercel/_shared/netlify-handler-adapter.mjs';

const handlers = {
  'admin-context': () => import('../netlify/functions/admin-context.mjs'),
  'admin-delete': () => import('../netlify/functions/admin-delete.mjs'),
  'admin-session': () => import('../netlify/functions/admin-session.mjs'),
  'admin-invitations-accept': () => import('../netlify/functions/admin-invitations-accept.mjs'),
  'admin-invitations-resend': () => import('../netlify/functions/admin-invitations-resend.mjs'),
  'admin-invitations-revoke': () => import('../netlify/functions/admin-invitations-revoke.mjs'),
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
