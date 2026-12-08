import test from 'node:test';
import assert from 'node:assert/strict';
import { pauseTask, resumeTask, validateRegister } from '../../scripts/task-controller.mjs';

function makeTask(overrides = {}) {
  return {
    id: 'SIM-004',
    title: 'Performance assessment',
    status: 'active',
    currentStage: 'implement',
    stageRecords: { inspect: { evidence: 'inspected' }, assess: { evidence: 'assessed' } },
    checkpoints: [{ note: 'Existing checkpoint', stage: 'assess', createdAt: '2026-12-01T00:00:00.000Z', branch: 'codex/simatu-work', gitStatus: '', changedFiles: [] }],
    changedFiles: ['scripts/old-change.mjs'],
    outstanding: ['Verify runtime logs'],
    verification: { checks: [{ name: 'prior-check', status: 'passed' }] },
    finalDiffReviewed: false,
    ...overrides
  };
}

function makeRegister(task = makeTask()) {
  return { version: 1, activeTaskId: task.id, nextTaskId: null, tasks: [task] };
}

test('pause preserves exact stage, evidence, verification, changed files and outstanding work', () => {
  const task = makeTask();
  pauseTask(task, 'Switch focus to moodboard', {
    branch: 'codex/simatu-work', status: ' M scripts/task-controller.mjs', files: ['scripts/task-controller.mjs']
  });

  assert.equal(task.status, 'paused');
  assert.equal(task.currentStage, 'implement');
  assert.deepEqual(task.pausedState.stageRecords, makeTask().stageRecords);
  assert.deepEqual(task.pausedState.verification, makeTask().verification);
  assert.deepEqual(task.pausedState.outstanding, ['Verify runtime logs']);
  assert.deepEqual(task.pausedState.changedFiles, ['scripts/old-change.mjs', 'scripts/task-controller.mjs']);
  assert.equal(task.checkpoints.length, 2);
  assert.equal(task.pauseHistory.length, 1);
});

test('resume restores saved progress and makes the paused task the sole active task', () => {
  const task = makeTask();
  const data = makeRegister(task);
  pauseTask(task, 'Switch focus', { files: ['scripts/task-controller.mjs'] });
  data.activeTaskId = null;
  data.nextTaskId = 'SIM-005';

  const resumed = resumeTask(data, 'SIM-004');
  assert.equal(resumed.status, 'active');
  assert.equal(resumed.currentStage, 'implement');
  assert.equal(data.activeTaskId, 'SIM-004');
  assert.equal(data.nextTaskId, null);
  assert.deepEqual(resumed.stageRecords, makeTask().stageRecords);
  assert.deepEqual(resumed.verification, makeTask().verification);
  assert.deepEqual(resumed.outstanding, ['Verify runtime logs']);
  assert.equal(resumed.pauseHistory[0].resumedAt, resumed.resumedAt);
  assert.equal('pausedState' in resumed, false);
});

test('register accepts a well-formed paused task without an active task', () => {
  const task = makeTask();
  pauseTask(task, 'Switch focus');
  const data = { version: 1, activeTaskId: null, nextTaskId: null, tasks: [task] };
  assert.deepEqual(validateRegister(data), []);
});

test('register rejects malformed paused snapshots and snapshots on non-paused tasks', () => {
  const task = makeTask();
  pauseTask(task, 'Switch focus');
  task.pausedState.changedFiles = 'not-an-array';
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [task] }).some(error => error.includes('Malformed paused state')));

  const active = makeTask();
  active.pausedState = { currentStage: 'implement' };
  assert.ok(validateRegister({ version: 1, activeTaskId: active.id, tasks: [active] }).some(error => error.includes('Only paused tasks')));
});

test('pause and resume reject invalid lifecycle transitions', () => {
  const queued = makeTask({ status: 'queued' });
  assert.throws(() => pauseTask(queued, 'reason'), /Only an active task/);
  assert.throws(() => pauseTask(makeTask(), '  '), /non-empty reason/);
  const missing = makeRegister();
  missing.activeTaskId = null;
  assert.throws(() => resumeTask(missing, 'SIM-404'), /Paused task not found/);
  assert.throws(() => resumeTask(makeRegister(), 'SIM-004'), /already active/);
});
