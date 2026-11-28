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
