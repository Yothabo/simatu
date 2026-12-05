import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { advanceTask, canComplete, changedPaths, validateRegister, validateTaskChanges } from '../scripts/task-controller.mjs';

function makeTask() {
  return {
    id: 'TEST-1',
    status: 'active',
    currentStage: 'inspect',
    stageRecords: {},
    checkpoints: [],
    changedFiles: [],
    outstanding: [],
    verification: { checks: [] },
    finalDiffReviewed: false
  };
}

test('validates a register with one active task', () => {
  const task = makeTask();
  assert.deepEqual(validateRegister({ version: 1, activeTaskId: task.id, tasks: [task] }), []);
});

test('rejects multiple active tasks', () => {
  const first = makeTask();
  const second = { ...makeTask(), id: 'TEST-2' };
  assert.ok(validateRegister({ version: 1, activeTaskId: first.id, tasks: [first, second] })
    .some(error => error.includes('Only one task')));
});

test('advances sequentially, requires evidence and owner approval, and checkpoints automatically', () => {
  const task = makeTask();
  assert.throws(() => advanceTask(task, ''), /evidence/);
  advanceTask(task, 'Inspected relevant files.', false, {
    branch: 'codex/simatu-work',
    status: ' M src/example.ts',
    files: ['src/example.ts']
  });
  assert.equal(task.currentStage, 'assess');
  assert.equal(task.checkpoints.length, 1);
  assert.equal(task.checkpoints[0].stage, 'inspect');
  assert.deepEqual(task.checkpoints[0].changedFiles, ['src/example.ts']);
  assert.deepEqual(task.changedFiles, ['src/example.ts']);

  advanceTask(task, 'Assessment findings recorded.');
  assert.equal(task.currentStage, 'plan');
  assert.throws(() => advanceTask(task, 'Plan ready.'), /approval/);
  advanceTask(task, 'Owner approved the implementation plan.', true);
  assert.equal(task.currentStage, 'implement');
  assert.equal(task.checkpoints.length, 3);
});

test('completion accepts verification evidence only when checks pass and diff is reviewed', () => {
  const task = makeTask();
  task.currentStage = 'verify';
  task.verification.checks = [{ name: 'controller tests', status: 'passed' }];
  assert.equal(canComplete(task, ''), false);
  assert.equal(canComplete(task, 'Verification evidence recorded.'), false);
  task.finalDiffReviewed = true;
  assert.equal(canComplete(task, 'Verification evidence recorded.'), true);
  task.verification.checks.push({ name: 'build', status: 'failed' });
  assert.equal(canComplete(task, 'Verification evidence recorded.'), false);
});

test('rejects changed files that are outside the active task scope', () => {
  const task = { ...makeTask(), scope: ['src/features/admin'], changedFiles: ['src/features/admin/AdminPage.tsx'] };
  const data = { version: 1, activeTaskId: task.id, tasks: [task] };
  assert.ok(validateTaskChanges(data, ['src/pages/Home.tsx']).some(error => error.includes('outside active task scope')));
});

test('requires every changed file to be recorded against the active task', () => {
  const task = { ...makeTask(), scope: ['src/features/admin'], changedFiles: [] };
  const data = { version: 1, activeTaskId: task.id, tasks: [task] };
  assert.ok(validateTaskChanges(data, ['src/features/admin/AdminPage.tsx']).some(error => error.includes('not recorded')));
});

test('allows task-register-only commits when no task is active', () => {
  const data = { version: 1, activeTaskId: null, tasks: [] };
  assert.deepEqual(validateTaskChanges(data, ['tasks/register.json']), []);
});


test('uses the deployed commit diff instead of Vercel-generated workspace changes', () => {
  const previousVercel = process.env.VERCEL;
  const previousCommitSha = process.env.VERCEL_GIT_COMMIT_SHA;
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const expected = execFileSync('git', ['diff', '--name-only', 'HEAD^', 'HEAD'], {
    encoding: 'utf8'
  }).trim().split(String.fromCharCode(10)).filter(Boolean);

  try {
    process.env.VERCEL = '1';
    process.env.VERCEL_GIT_COMMIT_SHA = head;
    assert.deepEqual(changedPaths(), expected);
  } finally {
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
    if (previousCommitSha === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
    else process.env.VERCEL_GIT_COMMIT_SHA = previousCommitSha;
  }
});
