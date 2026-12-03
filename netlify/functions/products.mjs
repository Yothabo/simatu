const json = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...headers,
    },
  });

const retiredResponse = () => json({
  error: 'The provider storefront product catalogue is retired. Physical products are managed and purchased through Simatu Marketplace.',
}, 410);

export default async function handler(request) {
  const method = request.method.toUpperCase();

  if (['GET', 'POST', 'PATCH', 'DELETE'].includes(method)) {
    return retiredResponse();
  }

  return json({ error: 'Method not allowed.' }, 405);
}
