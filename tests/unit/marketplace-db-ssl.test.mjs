import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { marketplaceDbSsl } from '../../netlify/functions/_shared/marketplace-db-ssl.mjs';

const previousCaFile = process.env.SUPABASE_DB_SSL_CA_FILE;
let tempDir;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'simatu-marketplace-tls-'));
  delete process.env.SUPABASE_DB_SSL_CA_FILE;
});

afterEach(() => {
  if (previousCaFile === undefined) delete process.env.SUPABASE_DB_SSL_CA_FILE;
  else process.env.SUPABASE_DB_SSL_CA_FILE = previousCaFile;
  rmSync(tempDir, { recursive: true, force: true });
});

describe('marketplaceDbSsl', () => {
  it('requires certificate verification when no local CA override is configured', () => {
    expect(marketplaceDbSsl()).toEqual({ rejectUnauthorized: true });
  });

  it('loads a configured PEM CA while keeping verification enabled', () => {
    const pem = '-----BEGIN CERTIFICATE-----\ntrusted-test-ca\n-----END CERTIFICATE-----';
    const caPath = join(tempDir, 'ca.pem');
    writeFileSync(caPath, pem, 'utf8');
    process.env.SUPABASE_DB_SSL_CA_FILE = caPath;

    expect(marketplaceDbSsl()).toEqual({ rejectUnauthorized: true, ca: pem });
  });

  it('rejects a configured file that is not a certificate PEM', () => {
    const caPath = join(tempDir, 'invalid.pem');
    writeFileSync(caPath, 'not a certificate', 'utf8');
    process.env.SUPABASE_DB_SSL_CA_FILE = caPath;

    expect(() => marketplaceDbSsl()).toThrow(/must contain a PEM certificate/);
  });

  it('fails clearly when the configured CA path cannot be read', () => {
    process.env.SUPABASE_DB_SSL_CA_FILE = join(tempDir, 'missing.pem');

    expect(() => marketplaceDbSsl()).toThrow(/CA file cannot be read/);
  });
});
