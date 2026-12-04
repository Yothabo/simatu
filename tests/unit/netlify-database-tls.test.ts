import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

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
      return /rejectUnauthorized\s*:\s*false/.test(source)
        || !source.includes('marketplaceDbSsl()');
    });

    expect(violations).toEqual([]);
  });
});
