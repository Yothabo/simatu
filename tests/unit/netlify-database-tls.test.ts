import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function collectSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectSourceFiles(path) : entry.isFile() ? [path] : [];
  });
}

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
