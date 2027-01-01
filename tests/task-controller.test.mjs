import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { amendTaskScope, archiveTasks, advanceTask, canComplete, getUnmetDependencies, recordCommittedPaths, resolveDelegatedTask, resumeTask, validateRegister, validateTaskChanges } from '../scripts/task-controller.mjs';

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


function makeQueuedTask(id, overrides = {}) {
  return {
    id,
    title: id,
    status: 'queued',
    currentStage: null,
    priority: 'P1',
    dependsOn: [],
    stageRecords: {},
    checkpoints: [],
    changedFiles: [],
    outstanding: [],
    verification: { checks: [] },
    finalDiffReviewed: false,
    ...overrides
  };
}

test('archives completed and superseded blocked tasks while pruning completed dependencies', () => {
  const completed = makeQueuedTask('SIM-DONE', { status: 'complete', currentStage: 'verify', completedAt: '2026-12-30T00:00:00.000Z' });
  const superseded = makeQueuedTask('SIM-OLD', { status: 'blocked', blockReason: 'Superseded programme.' });
  const live = makeQueuedTask('SIM-LIVE', { dependsOn: ['SIM-DONE'] });
  const data = { version: 1, activeTaskId: null, nextTaskId: 'SIM-LIVE', tasks: [completed, superseded, live] };
  const archive = archiveTasks(data, ['SIM-DONE', 'SIM-OLD'], 'Completed history and superseded programme.');
  assert.deepEqual(data.tasks.map(task => task.id), ['SIM-LIVE']);
  assert.deepEqual(live.dependsOn, []);
  assert.deepEqual(archive.entries.map(entry => entry.task.id), ['SIM-DONE', 'SIM-OLD']);
  assert.equal(archive.entries[1].reason, 'Completed history and superseded programme.');
  assert.deepEqual(validateRegister(data), []);
});

test('rejects archiving active, queued or standing tasks and requires explicit supersession for paused work', () => {
  for (const task of [
    makeQueuedTask('SIM-ACTIVE', { status: 'active', currentStage: 'implement' }),
    makeQueuedTask('SIM-QUEUED'),
    { ...makeQueuedTask('SIM-UI'), taskType: 'standing', status: 'standing', currentStage: null }
  ]) {
    const data = { version: 1, activeTaskId: task.status === 'active' ? task.id : null, tasks: [task] };
    assert.throws(() => archiveTasks(data, [task.id], 'Not eligible.'), /Cannot archive an executable or standing task/);
  }
  const paused = makeQueuedTask('SIM-PAUSED', { status: 'paused', currentStage: 'implement' });
  const pausedData = { version: 1, activeTaskId: null, tasks: [paused] };
  assert.throws(() => archiveTasks(pausedData, ['SIM-PAUSED'], 'Superseded.'), /explicitly marked superseded/);
  const archive = archiveTasks(pausedData, ['SIM-PAUSED'], 'Superseded.', null, { supersededIds: ['SIM-PAUSED'] });
  assert.equal(archive.entries[0].task.status, 'paused');
});

test('rejects archiving an incomplete blocked dependency while a live task still references it', () => {
  const blocked = makeQueuedTask('SIM-BLOCKED', { status: 'blocked' });
  const live = makeQueuedTask('SIM-LIVE', { dependsOn: ['SIM-BLOCKED'] });
  const data = { version: 1, activeTaskId: null, tasks: [blocked, live] };
  assert.throws(() => archiveTasks(data, ['SIM-BLOCKED'], 'Superseded.'), /incomplete dependencies still referenced/);
  assert.deepEqual(data.tasks.map(task => task.id), ['SIM-BLOCKED', 'SIM-LIVE']);
});

test('rejects duplicate archive IDs and duplicate archive entries', () => {
  const task = makeQueuedTask('SIM-DONE', { status: 'complete' });
  const data = { version: 1, activeTaskId: null, tasks: [task] };
  assert.throws(() => archiveTasks(data, ['SIM-DONE', 'SIM-DONE'], 'Duplicate.'), /must be unique/);
  const archive = { version: 1, entries: [{ task: { id: 'SIM-DONE' } }] };
  assert.throws(() => archiveTasks(data, ['SIM-DONE'], 'Duplicate.', archive), /already present/);
});

test('separates task governance, application build and Supabase audit workflow paths', () => {
  const build = fs.readFileSync(path.join(process.cwd(), '.github/workflows/simatu-build-verification.yml'), 'utf8');
  const governance = fs.readFileSync(path.join(process.cwd(), '.github/workflows/task-governance.yml'), 'utf8');
  const supabase = fs.readFileSync(path.join(process.cwd(), '.github/workflows/supabase-readonly-audit.yml'), 'utf8');
  assert.ok(build.includes('paths-ignore:'));
  assert.equal(build.includes("'tasks/**'"), false);
  assert.ok(build.includes("'task-requests/**'"));
  assert.ok(governance.includes("'tasks/**'"));
  assert.ok(governance.includes("'task-requests/inbox/**'"));
  assert.ok(governance.includes('npm run task:test'));
  assert.ok(supabase.includes("'database/**'"));
  assert.equal(supabase.includes("'tasks/**'"), false);
});

test('accepts each supported task priority', () => {
  for (const priority of ['P0', 'P1', 'P2']) {
    const task = makeQueuedTask('SIM-' + priority, { priority });
    assert.deepEqual(validateRegister({ version: 1, activeTaskId: null, tasks: [task] }), []);
  }
});

test('validates queued task priorities and rejects missing or invalid priorities', () => {
  const valid = makeQueuedTask('SIM-A', { priority: 'P0' });
  assert.deepEqual(validateRegister({ version: 1, activeTaskId: null, tasks: [valid] }), []);

  const missing = makeQueuedTask('SIM-B');
  delete missing.priority;
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [missing] })
    .some(error => error.includes('requires priority')));

  const invalid = makeQueuedTask('SIM-C', { priority: 'urgent' });
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [invalid] })
    .some(error => error.includes('Invalid priority')));
});

test('rejects unknown, duplicate, self-referential and cyclic task dependencies', () => {
  const unknown = makeQueuedTask('SIM-A', { dependsOn: ['SIM-MISSING'] });
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [unknown] })
    .some(error => error.includes('Unknown dependency')));

  const duplicate = makeQueuedTask('SIM-A', { dependsOn: ['SIM-B', 'SIM-B'] });
  const dependency = makeQueuedTask('SIM-B');
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [duplicate, dependency] })
    .some(error => error.includes('Duplicate dependencies')));

  const self = makeQueuedTask('SIM-A', { dependsOn: ['SIM-A'] });
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [self] })
    .some(error => error.includes('cannot depend on itself')));

  const first = makeQueuedTask('SIM-A', { dependsOn: ['SIM-B'] });
  const second = makeQueuedTask('SIM-B', { dependsOn: ['SIM-A'] });
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [first, second] })
    .some(error => error.includes('Dependency cycle detected')));
});

test('rejects a non-array dependency declaration', () => {
  const task = makeQueuedTask('SIM-A', { dependsOn: 'SIM-B' });
  assert.ok(validateRegister({ version: 1, activeTaskId: null, tasks: [task] })
    .some(error => error.includes('must be an array')));
});

test('activation dependency check permits only tasks whose dependencies are complete', () => {
  const prerequisite = makeQueuedTask('SIM-BASE', { status: 'complete', currentStage: 'verify' });
  const blockedPrerequisite = makeQueuedTask('SIM-BLOCKED', { status: 'blocked' });
  const candidate = makeQueuedTask('SIM-NEXT', { dependsOn: ['SIM-BASE', 'SIM-BLOCKED'] });
  const data = { version: 1, activeTaskId: null, tasks: [prerequisite, blockedPrerequisite, candidate] };

  assert.deepEqual(getUnmetDependencies(data, candidate), ['SIM-BLOCKED (blocked)']);
  prerequisite.status = 'complete';
  blockedPrerequisite.status = 'complete';
  assert.deepEqual(getUnmetDependencies(data, candidate), []);
});

test('resume dependency guard preserves paused work until every prerequisite is complete', () => {
  const prerequisite = makeQueuedTask('SIM-BASE', { status: 'queued' });
  const candidate = {
    ...makeQueuedTask('SIM-RESUME', { status: 'paused', currentStage: 'plan', dependsOn: ['SIM-BASE'] }),
    pausedState: {
      currentStage: 'plan',
      stageRecords: { inspect: { evidence: 'Inspected.' }, assess: { evidence: 'Assessed.' }, plan: { evidence: 'Approved.', approvedToImplement: true } },
      verification: { checks: [] },
      changedFiles: [],
      outstanding: [],
      checkpointCount: 1
    },
    pauseHistory: [{ pausedAt: '2026-12-27T00:00:00.000Z' }]
  };
  const data = { version: 1, activeTaskId: null, tasks: [prerequisite, candidate] };

  assert.throws(() => resumeTask(data, 'SIM-RESUME'), /unmet dependencies: SIM-BASE \(queued\)/);
  assert.equal(candidate.status, 'paused');
  assert.equal(candidate.currentStage, 'plan');
  assert.ok(candidate.pausedState);

  prerequisite.status = 'complete';
  const resumed = resumeTask(data, 'SIM-RESUME');
  assert.equal(resumed.status, 'active');
  assert.equal(resumed.currentStage, 'plan');
  assert.equal(data.activeTaskId, 'SIM-RESUME');
  assert.equal(resumed.pausedState, undefined);
});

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


test('pins the implementation base SHA in the approved PLAN record', () => {
  const task = { ...makeTask(), currentStage: 'plan' };
  const baseSha = 'a'.repeat(40);
  advanceTask(task, 'Owner approved the implementation plan.', true, { headSha: baseSha });
  assert.equal(task.currentStage, 'implement');
  assert.deepEqual(task.stageRecords.plan, {
    evidence: 'Owner approved the implementation plan.',
    completedAt: task.stageRecords.plan.completedAt,
    approvedToImplement: true,
    implementationBaseSha: baseSha
  });
});

test('records committed implementation paths only from the approved SIM-050 baseline and within task scope', () => {
  const task = {
    ...makeTask(),
    id: 'SIM-050',
    currentStage: 'implement',
    scope: ['src/systems/homepage', 'tests', 'server/functions', 'database/migrations', 'docs/architecture'],
    stageRecords: { plan: { approvedToImplement: true } }
  };
  const calls = [];
  const runGit = (_command, args) => {
    calls.push(args);
    if (args[0] === 'show') return 'chore(tasks): approve SIM-050 implementation plan';
    if (args[0] === 'merge-base') return '';
    if (args[0] === 'diff') return [
      'src/systems/homepage/discover/KineticMoodboard.tsx',
      'tests/unit/provider-discovery-contract.test.ts',
      'tasks/register.json',
      'task-requests/processed/req-20261230-024.json'
    ].join(String.fromCharCode(0));
    throw new Error('Unexpected git command: ' + args[0]);
  };
  const paths = recordCommittedPaths(task, 'a'.repeat(40), runGit);
  assert.deepEqual(paths, [
    'src/systems/homepage/discover/KineticMoodboard.tsx',
    'tests/unit/provider-discovery-contract.test.ts'
  ]);
  assert.deepEqual(task.changedFiles, paths);
  assert.deepEqual(task.checkpoints.at(-1).changedFiles, paths);
  assert.ok(calls.some(args => args[0] === 'merge-base'));
});

test('records already-committed implementation paths during VERIFY after implementation was completed', () => {
  const task = {
    ...makeTask(),
    id: 'SIM-056',
    currentStage: 'verify',
    scope: ['docs/policies', 'docs/governance', 'docs/implementation'],
    stageRecords: {
      plan: { approvedToImplement: true, implementationBaseSha: 'a'.repeat(40) },
      implement: { evidence: 'Policy implementation completed.' }
    }
  };
  const runGit = (_command, args) => {
    if (args[0] === 'show') return 'chore(tasks): approve SIM-056 implementation plan';
    if (args[0] === 'merge-base') return '';
    if (args[0] === 'diff') return [
      'docs/policies/SIMATU_SERVICE_MARKETPLACE_TRUST_SAFETY_PRIVACY_AND_OPERATING_POLICY.md',
      'docs/governance/PLATFORM_DATA_GOVERNANCE_AND_INFORMATION_LIFECYCLE_POLICY.md',
      'tasks/register.json'
    ].join(String.fromCharCode(0));
    throw new Error('Unexpected git command: ' + args[0]);
  };
  const paths = recordCommittedPaths(task, 'a'.repeat(40), runGit);
  assert.deepEqual(paths, [
    'docs/governance/PLATFORM_DATA_GOVERNANCE_AND_INFORMATION_LIFECYCLE_POLICY.md',
    'docs/policies/SIMATU_SERVICE_MARKETPLACE_TRUST_SAFETY_PRIVACY_AND_OPERATING_POLICY.md'
  ]);
  assert.deepEqual(task.changedFiles, paths);
  assert.equal(task.checkpoints.at(-1).stage, 'verify');
});

test('records NUL-delimited paths from real Git output, including filenames with spaces', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'simatu-committed-paths-'));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    git('init', '-b', 'codex/simatu-work');
    git('config', 'user.name', 'Task Controller Test');
    git('config', 'user.email', 'task-controller-test@example.invalid');
    fs.writeFileSync(path.join(cwd, 'README.md'), 'baseline\n');
    git('add', '.');
    git('commit', '-m', 'chore(tasks): approve SIM-061 implementation plan');
    const base = git('rev-parse', 'HEAD').trim();
    fs.mkdirSync(path.join(cwd, 'scripts'));
    fs.mkdirSync(path.join(cwd, 'tests', 'unit'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'scripts', 'task controller.mjs'), 'export {};\n');
    fs.writeFileSync(path.join(cwd, 'tests', 'unit', 'controller.test.mjs'), 'test("ok", () => {});\n');
    git('add', '.');
    git('commit', '-m', 'fix(tasks): update committed path recorder');
    const task = {
      ...makeTask(),
      id: 'SIM-060',
      currentStage: 'implement',
      scope: ['scripts', 'tests'],
      stageRecords: { plan: { approvedToImplement: true, implementationBaseSha: base } }
    };
    const recorded = recordCommittedPaths(task, base, execFileSync, null, cwd);
    assert.deepEqual(recorded, ['scripts/task controller.mjs', 'tests/unit/controller.test.mjs']);
    assert.deepEqual(task.changedFiles, recorded);
    assert.deepEqual(task.checkpoints.at(-1).changedFiles, recorded);
    const mismatchedTask = { ...task, stageRecords: { plan: { approvedToImplement: true, implementationBaseSha: 'b'.repeat(40) } } };
    assert.throws(() => recordCommittedPaths(mismatchedTask, base, execFileSync, null, cwd), /must match the implementation baseline/);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

test('rejects committed-path recording for an unapproved plan or out-of-scope history', () => {
  const task = { ...makeTask(), id: 'SIM-050', currentStage: 'implement', scope: ['src'], stageRecords: { plan: { approvedToImplement: true } } };
  const runGit = (_command, args) => {
    if (args[0] === 'show') return 'chore(tasks): approve SIM-050 implementation plan';
    if (args[0] === 'merge-base') return '';
    if (args[0] === 'diff') return 'README.md';
    throw new Error('Unexpected git command.');
  };
  assert.throws(() => recordCommittedPaths({ ...task, stageRecords: {} }, 'a'.repeat(40), runGit), /approved plan/);
  assert.throws(() => recordCommittedPaths(task, 'a'.repeat(40), runGit), /outside SIM-050 and its explicitly delegated task scope/);
  assert.throws(() => recordCommittedPaths(task, 'not-a-commit', runGit), /40-character/);
});

test('resolves completed SIM-060 scope for SIM-050 historical path reconciliation', () => {
  const completedGovernanceTask = {
    id: 'SIM-060',
    status: 'complete',
    scope: ['scripts/task-controller.mjs', 'tests/task-controller.test.mjs', 'docs/engineering']
  };
  assert.equal(resolveDelegatedTask({ id: 'SIM-050' }, [completedGovernanceTask]), completedGovernanceTask);
  assert.equal(resolveDelegatedTask({ id: 'SIM-050' }, []), null);
  assert.equal(resolveDelegatedTask({ id: 'SIM-051' }, [completedGovernanceTask]), null);
});

test('defers committed governance files only to the explicitly scoped SIM-060 task', () => {
  const task = {
    ...makeTask(),
    id: 'SIM-050',
    currentStage: 'implement',
    scope: ['src/systems/homepage', 'tests', 'server/functions', 'database/migrations', 'docs/architecture'],
    stageRecords: { plan: { approvedToImplement: true } }
  };
  const governanceTask = {
    id: 'SIM-060',
    status: 'complete',
    scope: ['scripts/task-controller.mjs', 'scripts/process-task-request.mjs', 'tests', 'docs/engineering']
  };
  const runGit = (_command, args) => {
    if (args[0] === 'show') return 'chore(tasks): approve SIM-050 implementation plan';
    if (args[0] === 'merge-base') return '';
    if (args[0] === 'diff') return [
      'src/systems/homepage/discover/KineticMoodboard.tsx',
      'scripts/task-controller.mjs',
      'scripts/process-task-request.mjs'
    ].join(String.fromCharCode(0));
    throw new Error('Unexpected git command.');
  };
  const paths = recordCommittedPaths(task, 'a'.repeat(40), runGit, governanceTask);
  assert.deepEqual(paths, ['src/systems/homepage/discover/KineticMoodboard.tsx']);
  assert.deepEqual(task.changedFiles, ['src/systems/homepage/discover/KineticMoodboard.tsx']);
  assert.deepEqual(task.checkpoints.at(-1).deferredPaths, [
    'scripts/process-task-request.mjs',
    'scripts/task-controller.mjs'
  ]);
  assert.equal(task.checkpoints.at(-1).deferredToTask, 'SIM-060');
});

test('assigns deferred committed paths to the unique task whose declared scope owns them', () => {
  const activeTask = {
    ...makeTask(),
    id: 'SIM-063',
    currentStage: 'implement',
    scope: ['database/migrations', 'server/functions/marketplace-discovery-tiles.mjs'],
    stageRecords: { plan: { approvedToImplement: true } }
  };
  const governanceTask = {
    id: 'SIM-064',
    status: 'paused',
    scope: ['scripts/task-controller.mjs', 'scripts/process-task-request.mjs', 'tests/task-controller.test.mjs']
  };
  const runGit = (_command, args) => {
    if (args[0] === 'show') return 'chore(tasks): process remote request req-20261231-010';
    if (args[0] === 'merge-base') return '';
    if (args[0] === 'diff') return [
      'database/migrations/20261230_001_service_provider_taxonomy_and_capabilities.sql',
      'scripts/task-controller.mjs',
      'scripts/process-task-request.mjs'
    ].join(String.fromCharCode(0));
    throw new Error('Unexpected git command: ' + args[0]);
  };
  const paths = recordCommittedPaths(activeTask, 'a'.repeat(40), runGit, [activeTask, governanceTask]);
  assert.deepEqual(paths, ['database/migrations/20261230_001_service_provider_taxonomy_and_capabilities.sql']);
  assert.deepEqual(activeTask.checkpoints.at(-1).deferredPaths, [
    'scripts/process-task-request.mjs',
    'scripts/task-controller.mjs'
  ]);
  assert.equal(activeTask.checkpoints.at(-1).deferredToTask, 'SIM-064');
});

test('rejects ambiguous delegated ownership when multiple tasks claim every deferred path', () => {
  const activeTask = {
    ...makeTask(),
    id: 'SIM-063',
    currentStage: 'implement',
    scope: ['database/migrations'],
    stageRecords: { plan: { approvedToImplement: true } }
  };
  const first = { id: 'SIM-064', status: 'paused', scope: ['scripts'] };
  const second = { id: 'SIM-065', status: 'queued', scope: ['scripts'] };
  const runGit = (_command, args) => {
    if (args[0] === 'show') return 'chore(tasks): process remote request req-20261231-010';
    if (args[0] === 'merge-base') return '';
    if (args[0] === 'diff') return ['database/migrations/001.sql', 'scripts/task-controller.mjs'].join(String.fromCharCode(0));
    throw new Error('Unexpected git command: ' + args[0]);
  };
  assert.throws(() => recordCommittedPaths(activeTask, 'a'.repeat(40), runGit, [activeTask, first, second]),
    /outside SIM-063 and its explicitly delegated task scope/);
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


function makeStandingUiTask() {
  return { id: 'SIM-UI', taskType: 'standing', title: 'Continuous UI Maintenance', status: 'standing', currentStage: null,
    scope: ['src', 'public', 'tests/unit'], stageRecords: {}, checkpoints: [], changedFiles: [], outstanding: [],
    verification: { checks: [] }, finalDiffReviewed: false };
}

test('allows the permanent standing UI task alongside one active normal task', () => {
  const active = makeTask();
  assert.deepEqual(validateRegister({ version: 1, activeTaskId: active.id, tasks: [active, makeStandingUiTask()] }), []);
});

test('rejects a standing task that enters the normal lifecycle', () => {
  const standing = { ...makeStandingUiTask(), status: 'active', currentStage: 'inspect' };
  assert.ok(validateRegister({ version: 1, activeTaskId: standing.id, tasks: [standing] }).some(error => error.includes('Standing task')));
});

test('routes explicitly marked UI-only presentation changes through SIM-UI without task checkpoints', () => {
  const active = { ...makeTask(), scope: ['netlify/functions'], changedFiles: [] };
  const data = { version: 1, activeTaskId: active.id, tasks: [active, makeStandingUiTask()] };
  assert.deepEqual(validateTaskChanges(data, ['src/systems/homepage/pages/MarketplaceProductDetailPage.tsx',
    'src/systems/homepage/discover/marketplace-product-card.css', 'tests/unit/MarketplaceProductDetailPage.test.tsx'], { uiMaintenance: true }), []);
});

test('prevents UI maintenance mode from bypassing backend, data or configuration task scope', () => {
  const active = makeTask();
  const data = { version: 1, activeTaskId: active.id, tasks: [active, makeStandingUiTask()] };
  const errors = validateTaskChanges(data, ['netlify/functions/marketplace-products.mjs',
    'database/migrations/20261212_017_example.sql', 'package.json'], { uiMaintenance: true });
  assert.equal(errors.length, 3);
  assert.ok(errors.every(error => error.includes('non-presentation')));
});

test('normal task guard remains mandatory when UI maintenance mode is not explicitly selected', () => {
  const active = { ...makeTask(), scope: ['netlify/functions'], changedFiles: [] };
  const data = { version: 1, activeTaskId: active.id, tasks: [active, makeStandingUiTask()] };
  assert.ok(validateTaskChanges(data, ['src/pages/Admin.tsx']).some(error => error.includes('outside active task scope')));
});


test('amends queued or paused task scope with an owner audit record', () => {
  const task = { ...makeQueuedTask('SIM-063'), scope: ['server/functions'] };
  const added = amendTaskScope(task, ['tests/unit/discovery-taxonomy.test.ts', 'tests/unit/vercel/marketplace-discovery-tiles.test.mjs'],
    'Include required SIM-063 discovery resilience verification suites.');
  assert.deepEqual(added, ['tests/unit/discovery-taxonomy.test.ts', 'tests/unit/vercel/marketplace-discovery-tiles.test.mjs']);
  assert.deepEqual(task.scope, [
    'server/functions',
    'tests/unit/discovery-taxonomy.test.ts',
    'tests/unit/vercel/marketplace-discovery-tiles.test.mjs'
  ]);
  assert.equal(task.scopeAmendments.length, 1);
  assert.equal(task.scopeAmendments[0].actor, 'repository-owner');
  assert.equal(task.scopeAmendments[0].statusAtAmendment, 'queued');
});

test('rejects unsafe, duplicate, empty or active-task scope amendments', () => {
  const paused = { ...makeQueuedTask('SIM-063'), status: 'paused' };
  assert.throws(() => amendTaskScope(paused, ['../outside'], 'reason'), /invalid repository-relative path/);
  assert.throws(() => amendTaskScope(paused, ['tests/a', 'tests/a'], 'reason'), /must be unique/);
  assert.throws(() => amendTaskScope(paused, [], 'reason'), /at least one path/);
  assert.throws(() => amendTaskScope({ ...paused, status: 'active' }, ['tests/a'], 'reason'), /queued or paused/);
});


test('allows scoped architecture plan artifacts during PLAN without implementation path recording', () => {
  const task = { ...makeTask(), currentStage: 'plan', scope: ['docs/architecture'], changedFiles: [] };
  const data = { version: 1, activeTaskId: task.id, tasks: [task] };
  assert.deepEqual(validateTaskChanges(data, ['docs/architecture/SIM-064_GOVERNED_TASK_SCOPE_AMENDMENTS.md']), []);
  assert.ok(validateTaskChanges(data, ['docs/architecture/other-not-a-task-plan.md'])
    .some(error => error.includes('not recorded')));
});
