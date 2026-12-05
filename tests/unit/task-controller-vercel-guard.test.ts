import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { changedPaths } from '../../scripts/task-controller.mjs';

const previousVercel = process.env.VERCEL;
const previousCommitSha = process.env.VERCEL_GIT_COMMIT_SHA;

afterEach(() => {
  if (previousVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = previousVercel;

  if (previousCommitSha === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
  else process.env.VERCEL_GIT_COMMIT_SHA = previousCommitSha;
});

describe('Vercel task scope guard', () => {
  it('validates the deployed commit diff instead of generated workspace files', () => {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const expected = execFileSync('git', ['diff', '--name-only', 'HEAD^', 'HEAD'], {
      encoding: 'utf8',
    }).trim().split(String.fromCharCode(10)).filter(Boolean);

    process.env.VERCEL = '1';
    process.env.VERCEL_GIT_COMMIT_SHA = head;

    expect(changedPaths()).toEqual(expected);
  });

  it('rejects Vercel metadata that does not match the checked-out commit', () => {
    process.env.VERCEL = '1';
    process.env.VERCEL_GIT_COMMIT_SHA = 'a'.repeat(40);

    expect(() => changedPaths()).toThrow(
      'Vercel commit metadata does not match the checked-out HEAD.',
    );
  });
});
