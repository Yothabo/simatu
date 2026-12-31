import { withVercelRequest } from '../vercel/_shared/request-adapter.mjs';

async function dispatch(request) {
  const incomingUrl = new URL(request.url);
  const route = incomingUrl.searchParams.get('__simatu_route');
  if (!['activity', 'provider-discovery', 'provider-account'].includes(route)) return Response.json({ error: 'API route not found.' }, { status: 404 });
  incomingUrl.searchParams.delete('__simatu_route');
  const module = route === 'provider-discovery'
    ? await import('../server/functions/provider-discovery.mjs')
    : route === 'provider-account'
      ? await import('../server/functions/provider-account.mjs')
      : await import('../server/functions/activity.mjs');
  incomingUrl.pathname = route === 'provider-discovery'
    ? '/api/provider-discovery'
    : route === 'provider-account'
      ? '/api/provider-account'
      : '/api/activity';
  const method = request.method.toUpperCase();
  const init = { method, headers: request.headers };
  if (method !== 'GET' && method !== 'HEAD' && request.body) {
    init.body = request.body;
    init.duplex = 'half';
  }
  return module.default(new Request(incomingUrl, init));
}

export default withVercelRequest(dispatch);
