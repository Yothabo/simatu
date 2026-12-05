import { readFileSync } from 'node:fs';

/**
 * Keep PostgreSQL TLS verification enabled in every environment.
 * Local Netlify development may trust a custom certificate by providing
 * SUPABASE_DB_SSL_CA_FILE (PEM file path); never disable verification.
 */
export function marketplaceDbSsl() {
  const caFile = process.env.SUPABASE_DB_SSL_CA_FILE;
  if (!caFile) return { rejectUnauthorized: true };
  let ca;
  try {
    ca = readFileSync(caFile, 'utf8');
  } catch (error) {
    throw new Error('SUPABASE_DB_SSL_CA_FILE is set but the CA file cannot be read.', { cause: error });
  }
  if (!ca.includes('-----BEGIN CERTIFICATE-----')) {
    throw new Error('SUPABASE_DB_SSL_CA_FILE must contain a PEM certificate.');
  }
  return { rejectUnauthorized: true, ca };
}

/**
 * Resolve the database URL used by Netlify function pools.
 *
 * Keep this separate from SUPABASE_DB_URL, which remains the migration
 * connection used by Termux/psql. A hosted serverless runtime should use
 * Supavisor transaction mode (port 6543); a deliberately local Supabase
 * stack may use its local database port (normally 54322).
 *
 * Never fall back to the migration URL: a missing runtime setting must fail
 * closed rather than silently reconnecting every function to session mode.
 */
export function runtimeDatabaseUrl() {
  const connectionString = process.env.SUPABASE_DB_RUNTIME_URL;
  if (!connectionString) {
    throw new Error('SUPABASE_DB_RUNTIME_URL is required for Netlify database access.');
  }

  let parsed;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error('SUPABASE_DB_RUNTIME_URL must be a valid PostgreSQL connection URL.');
  }

  if (
    !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    !parsed.hostname ||
    !parsed.port ||
    !parsed.pathname || parsed.pathname === '/'
  ) {
    throw new Error('SUPABASE_DB_RUNTIME_URL must include a PostgreSQL host, port and database.');
  }

  return connectionString;
}
