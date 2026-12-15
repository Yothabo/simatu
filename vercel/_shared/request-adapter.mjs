import { Readable } from 'node:stream';

const HOP_BY_HOP_HEADERS = new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade','host','content-length']);

function toFetchHeaders(nodeHeaders = {}) {
  const headers = new Headers();
  for (const [name, rawValue] of Object.entries(nodeHeaders)) {
    if (HOP_BY_HOP_HEADERS.has(name.toLowerCase()) || rawValue == null) continue;
    for (const value of Array.isArray(rawValue) ? rawValue : [rawValue]) headers.append(name, String(value));
  }
  return headers;
}

function toFetchRequest(nodeRequest) {
  const protocol = nodeRequest.headers['x-forwarded-proto']?.split(',')[0]?.trim() || 'https';
  const host = nodeRequest.headers['x-forwarded-host']?.split(',')[0]?.trim() || nodeRequest.headers.host;
  if (!host) throw new Error('Request host is missing.');
  const url = new URL(nodeRequest.url || '/', `${protocol}://${host}`);
  const method = (nodeRequest.method || 'GET').toUpperCase();
  const init = { method, headers: toFetchHeaders(nodeRequest.headers) };
  if (method !== 'GET' && method !== 'HEAD') {
    if (nodeRequest.body !== undefined) {
      const parsedBody = nodeRequest.body;
      const contentType = String(nodeRequest.headers['content-type'] || '').toLowerCase();
      if (Buffer.isBuffer(parsedBody) || parsedBody instanceof Uint8Array || typeof parsedBody === 'string') {
        init.body = parsedBody;
      } else if (contentType.includes('application/x-www-form-urlencoded') && parsedBody && typeof parsedBody === 'object') {
        init.body = new URLSearchParams(parsedBody).toString();
      } else {
        init.body = JSON.stringify(parsedBody);
      }
    } else {
      init.body = Readable.toWeb(nodeRequest);
      init.duplex = 'half';
    }
  }
  return new Request(url, init);
}

async function writeFetchResponse(fetchResponse, nodeResponse, method) {
  nodeResponse.statusCode = fetchResponse.status;
  fetchResponse.headers.forEach((value, name) => {
    if (name.toLowerCase() !== 'set-cookie') nodeResponse.setHeader(name, value);
  });
  const cookies = fetchResponse.headers.getSetCookie?.() || [];
  if (cookies.length) nodeResponse.setHeader('set-cookie', cookies);
  if (method === 'HEAD' || fetchResponse.status === 204 || fetchResponse.status === 304) {
    nodeResponse.end();
    return;
  }
  nodeResponse.end(Buffer.from(await fetchResponse.arrayBuffer()));
}

export function withVercelRequest(handler) {
  if (typeof handler !== 'function') throw new TypeError('A Web Request handler is required.');
  return async function vercelRequestAdapter(nodeRequest, nodeResponse) {
    try {
      const request = toFetchRequest(nodeRequest);
      const response = await handler(request);
      if (!(response instanceof Response)) throw new TypeError('The API handler must return a Web Response.');
      await writeFetchResponse(response, nodeResponse, request.method);
    } catch (error) {
      console.error('[vercel-api-adapter] request failed', error);
      if (nodeResponse.headersSent) {
        nodeResponse.destroy(error);
        return;
      }
      nodeResponse.statusCode = 500;
      nodeResponse.setHeader('content-type', 'application/json; charset=utf-8');
      nodeResponse.setHeader('cache-control', 'no-store');
      nodeResponse.end(JSON.stringify({ error: 'Internal server error.' }));
    }
  };
}
