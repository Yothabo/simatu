import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { marketplaceDbSsl, runtimeDatabaseUrl } from '../../netlify/functions/_shared/marketplace-db-ssl.mjs';

function collectSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectSourceFiles(path) : entry.isFile() ? [path] : [];
  });
}

describe('Netlify endpoint input validation', () => {
  it('uses hexadecimal UUID validation for every UUID-bearing endpoint', () => {
    const root = resolve(process.cwd(), 'netlify/functions');
    const invalidUuidPatterns = ['[1-8][0-9]{3}', '[89ab][0-9]{3}'];
    const violations = collectSourceFiles(root).filter((path) => {
      if (!path.endsWith('.mjs')) return false;
      const source = readFileSync(path, 'utf8');
      return invalidUuidPatterns.some((pattern) => source.includes(pattern));
    });

    expect(violations).toEqual([]);
  });
});

describe('Netlify PostgreSQL transport security', () => {
  it('requires the shared certificate-verifying TLS configuration for every database pool', () => {
    const root = resolve(process.cwd(), 'netlify/functions');
    const poolFiles = collectSourceFiles(root).filter((path) => {
      return path.endsWith('.mjs') && readFileSync(path, 'utf8').includes('new Pool(');
    });

    expect(poolFiles.length).toBeGreaterThan(0);

    const violations = poolFiles.filter((path) => {
      const source = readFileSync(path, 'utf8');
      return /rejectUnauthorized\\s*:\\s*false/.test(source)
        || !source.includes('marketplaceDbSsl()');
    });

    expect(violations).toEqual([]);
  });
});

describe('Netlify PostgreSQL TLS configuration', () => {
  const originalCaFile = process.env.SUPABASE_DB_SSL_CA_FILE;

  afterEach(() => {
    if (originalCaFile === undefined) delete process.env.SUPABASE_DB_SSL_CA_FILE;
    else process.env.SUPABASE_DB_SSL_CA_FILE = originalCaFile;
  });

  it('uses the bundled Supabase Root 2021 CA and keeps certificate verification enabled', () => {
    delete process.env.SUPABASE_DB_SSL_CA_FILE;

    const ssl = marketplaceDbSsl();

    expect(ssl.rejectUnauthorized).toBe(true);
    expect(ssl.ca).toMatch(/^-----BEGIN CERTIFICATE-----/);
    expect(ssl.ca).toContain('MIIDxDCCAqyg');
    expect(ssl.ca).toContain('-----END CERTIFICATE-----');
  });

  it('allows an explicit local CA file override without disabling verification', () => {
    const directory = mkdtempSync(join(tmpdir(), 'simatu-db-ca-'));
    const caFile = join(directory, 'override.crt');
    const customCa = '-----BEGIN CERTIFICATE-----\\ncustom-test-certificate\\n-----END CERTIFICATE-----';

    try {
      writeFileSync(caFile, customCa);
      process.env.SUPABASE_DB_SSL_CA_FILE = caFile;

      expect(marketplaceDbSsl()).toEqual({ rejectUnauthorized: true, ca: customCa });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('fails closed when an explicitly configured CA file cannot be read', () => {
    process.env.SUPABASE_DB_SSL_CA_FILE = join(tmpdir(), 'simatu-missing-ca-file.crt');

    expect(() => marketplaceDbSsl()).toThrow(
      'SUPABASE_DB_SSL_CA_FILE is set but the CA file cannot be read.',
    );
  });

  it('rejects a CA override that is not a complete PEM certificate', () => {
    const directory = mkdtempSync(join(tmpdir(), 'simatu-db-ca-invalid-'));
    const caFile = join(directory, 'invalid.crt');

    try {
      writeFileSync(caFile, 'not-a-certificate');
      process.env.SUPABASE_DB_SSL_CA_FILE = caFile;

      expect(() => marketplaceDbSsl()).toThrow(
        'SUPABASE_DB_SSL_CA_FILE must contain a PEM certificate.',
      );
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe('Netlify runtime database connection', () => {
  const originalRuntimeUrl = process.env.SUPABASE_DB_RUNTIME_URL;
  const originalMigrationUrl = process.env.SUPABASE_DB_URL;

  afterEach(() => {
    if (originalRuntimeUrl === undefined) delete process.env.SUPABASE_DB_RUNTIME_URL;
    else process.env.SUPABASE_DB_RUNTIME_URL = originalRuntimeUrl;

    if (originalMigrationUrl === undefined) delete process.env.SUPABASE_DB_URL;
    else process.env.SUPABASE_DB_URL = originalMigrationUrl;
  });

  it('requires the runtime URL and never falls back to the migration URL', () => {
    delete process.env.SUPABASE_DB_RUNTIME_URL;
    process.env.SUPABASE_DB_URL = 'postgresql://migration-user:secret@db.example.test:5432/postgres';

    expect(() => runtimeDatabaseUrl()).toThrow(
      'SUPABASE_DB_RUNTIME_URL is required for Netlify database access.',
    );
  });

  it('accepts the hosted Supavisor transaction pooler URL', () => {
    const url = 'postgresql://runtime-user:secret@aws-0-region.pooler.supabase.com:6543/postgres';
    process.env.SUPABASE_DB_RUNTIME_URL = url;

    expect(runtimeDatabaseUrl()).toBe(url);
  });

  it('accepts an intentionally configured local Supabase database URL', () => {
    const url = 'postgresql://postgres:secret@127.0.0.1:54322/postgres';
    process.env.SUPABASE_DB_RUNTIME_URL = url;

    expect(runtimeDatabaseUrl()).toBe(url);
  });

  it('rejects a malformed connection URL without echoing its value', () => {
    process.env.SUPABASE_DB_RUNTIME_URL = 'not-a-url';

    expect(() => runtimeDatabaseUrl()).toThrow(
      'SUPABASE_DB_RUNTIME_URL must be a valid PostgreSQL connection URL.',
    );
  });

  it.each([
    'https://db.example.test:6543/postgres',
    'postgresql://runtime-user:secret@db.example.test/postgres',
    'postgresql://runtime-user:secret@db.example.test:6543',
  ])('rejects an incomplete PostgreSQL connection URL: %s', (url) => {
    process.env.SUPABASE_DB_RUNTIME_URL = url;

    expect(() => runtimeDatabaseUrl()).toThrow(
      'SUPABASE_DB_RUNTIME_URL must include a PostgreSQL host, port and database.',
    );
  });
});

describe('Netlify runtime database pool configuration', () => {
  it('uses the dedicated runtime URL for every PostgreSQL pool', () => {
    const root = resolve(process.cwd(), 'netlify/functions');
    const poolFiles = collectSourceFiles(root).filter((path) => {
      return path.endsWith('.mjs') && readFileSync(path, 'utf8').includes('new Pool(');
    });

    expect(poolFiles.length).toBeGreaterThan(0);

    const violations = poolFiles.filter((path) => {
      const source = readFileSync(path, 'utf8');
      return !source.includes('runtimeDatabaseUrl()')
        || /connectionString\\s*:\\s*process\\.env\\.SUPABASE_DB_URL/.test(source);
    });

    expect(violations).toEqual([]);
  });
});

describe('Netlify PostgreSQL pool bounds', () => {
  it('sets finite connection and idle timeouts for every database pool', () => {
    const root = resolve(process.cwd(), 'netlify/functions');
    const poolFiles = collectSourceFiles(root).filter((path) => {
      return path.endsWith('.mjs') && readFileSync(path, 'utf8').includes('new Pool(');
    });

    expect(poolFiles.length).toBe(42);

    const violations = poolFiles.filter((path) => {
      const source = readFileSync(path, 'utf8');
      return !/connectionTimeoutMillis\\s*:\\s*10000/.test(source)
        || !/idleTimeoutMillis\\s*:\\s*10000/.test(source);
    });

    expect(violations).toEqual([]);
  });
});
