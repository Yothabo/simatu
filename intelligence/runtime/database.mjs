import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { SUPABASE_ROOT_CA } from '../../server/functions/_shared/supabase-root-ca.mjs';

let pool;

export function intelligenceDatabaseUrl(env = process.env) {
  const connectionString = env.INTELLIGENCE_DATABASE_URL;
  if (!connectionString) throw new Error('INTELLIGENCE_DATABASE_URL is required.');
  let parsed;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error('INTELLIGENCE_DATABASE_URL must be a valid PostgreSQL URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)
    || !parsed.hostname
    || !parsed.port
    || !parsed.pathname
    || parsed.pathname === '/') {
    throw new Error('INTELLIGENCE_DATABASE_URL must include a PostgreSQL host, port and database.');
  }
  return connectionString;
}

export function intelligenceDatabaseSsl(env = process.env) {
  const caFile = env.INTELLIGENCE_DB_SSL_CA_FILE;
  if (!caFile) return { rejectUnauthorized: true, ca: SUPABASE_ROOT_CA };

  let ca;
  try {
    ca = readFileSync(caFile, 'utf8');
  } catch (error) {
    throw new Error('INTELLIGENCE_DB_SSL_CA_FILE is set but cannot be read.', { cause: error });
  }
  if (!ca.includes('-----BEGIN CERTIFICATE-----') || !ca.includes('-----END CERTIFICATE-----')) {
    throw new Error('INTELLIGENCE_DB_SSL_CA_FILE must contain a PEM certificate.');
  }
  return { rejectUnauthorized: true, ca };
}

export function getIntelligencePool(env = process.env) {
  if (!pool) {
    pool = new Pool({
      connectionString: intelligenceDatabaseUrl(env),
      ssl: intelligenceDatabaseSsl(env),
      max: 2,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }
  return pool;
}
