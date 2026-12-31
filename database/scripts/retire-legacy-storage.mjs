import { readFileSync } from 'node:fs';

const APPLY = process.argv.includes('--apply');
const ENV_PATH = new URL('../../.env', import.meta.url);

function readEnvFile() {
  let source = '';
  try {
    source = readFileSync(ENV_PATH, 'utf8');
  } catch {
    return {};
  }
  const values = {};
  for (const line of source.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    values[match[1]] = value;
  }
  return values;
}

const fileEnv = readEnvFile();
const baseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL ||
  fileEnv.SUPABASE_URL || fileEnv.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || fileEnv.SUPABASE_SERVICE_ROLE_KEY || '';

if (!baseUrl || !serviceKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required (environment or .env).');
}

async function storageRequest(path, init = {}) {
  const response = await fetch(baseUrl + '/storage/v1' + path, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: 'Bearer ' + serviceKey,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 300);
    throw new Error('Storage API request failed (' + response.status + '): ' + detail);
  }
  return response.status === 204 ? null : response.json();
}

async function listAllFiles(bucket, prefix = '') {
  const items = await storageRequest('/object/list/' + encodeURIComponent(bucket), {
    method: 'POST',
    body: JSON.stringify({ prefix, limit: 1000, offset: 0, sortBy: { column: 'name', order: 'asc' } }),
  });
  const paths = [];
  for (const item of items || []) {
    const itemPath = prefix ? prefix + '/' + item.name : item.name;
    if (item.id || item.metadata) paths.push(itemPath);
    else paths.push(...await listAllFiles(bucket, itemPath));
  }
  return paths;
}

async function retireBucket(bucket) {
  let paths;
  try {
    paths = await listAllFiles(bucket);
  } catch (error) {
    if (String(error.message).includes('(404)')) {
      console.log(bucket + ': already absent');
      return;
    }
    throw error;
  }

  for (let offset = 0; offset < paths.length; offset += 1000) {
    const batch = paths.slice(offset, offset + 1000);
    await storageRequest('/object/' + encodeURIComponent(bucket), {
      method: 'DELETE',
      body: JSON.stringify({ prefixes: batch }),
    });
  }

  await storageRequest('/bucket/' + encodeURIComponent(bucket), { method: 'DELETE' });
  console.log(bucket + ': deleted ' + paths.length + ' object(s) and removed bucket');
}

if (!APPLY) {
  console.log('Dry run only. Target buckets: products, marketplace-media.');
  console.log('Run with --apply to permanently delete their objects and buckets.');
} else {
  for (const bucket of ['products', 'marketplace-media']) await retireBucket(bucket);
}
