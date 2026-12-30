import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { assertRequestContext, assertTaskTarget, buildControllerArgs, processTaskRequest, selectRequestPath, validateRequest } from '../../scripts/process-task-request.mjs';
import { validateTaskChanges } from '../../scripts/task-controller.mjs';
const request = (overrides = {}) => ({ version: 1, requestId: 'req-20261230-001', command: 'advance', taskId: 'SIM-059', args: { evidence: 'Inspection evidence recorded.' }, ...overrides });

describe('remote task request schema', () => {
  it('accepts a valid versioned request', () => expect(validateRequest(request(), 'req-20261230-001').taskId).toBe('SIM-059'));
  it('rejects unsupported versions, commands, task IDs and unknown fields', () => {
    expect(() => validateRequest(request({ version: 2 }), 'req-20261230-001')).toThrow(/version/);
    expect(() => validateRequest(request({ command: 'exec' }), 'req-20261230-001')).toThrow(/Unsupported/);
    expect(() => validateRequest(request({ taskId: 'main' }), 'req-20261230-001')).toThrow(/taskId/);
    expect(() => validateRequest({ ...request(), shell: 'echo unsafe' }, 'req-20261230-001')).toThrow(/unsupported field/);
  });
  it('requires the request ID to match the committed filename', () => expect(() => validateRequest(request(), 'req-20261230-002')).toThrow(/match the inbox filename/));
  it('preserves semicolons in scalar arguments while rejecting them in joined lists and control characters', () => {
    const scalar = request({ args: { evidence: 'one;two' } });
    expect(buildControllerArgs(validateRequest(scalar, scalar.requestId))).toEqual(['advance', 'SIM-059', '--evidence', 'one;two']);
    const create = request({ command: 'create', taskId: 'SIM-060', args: { title: 'Task', priority: 'P1', scope: ['src/foo;bar'] } });
    expect(() => validateRequest(create, create.requestId)).toThrow(/forbidden separators/);
    expect(() => validateRequest(request({ args: { evidence: 'bad\nvalue' } }), 'req-20261230-001')).toThrow(/control characters/);
  });  it('rejects null values for optional array fields instead of treating them as omitted', () => {
    const createWithNullDependencies = request({ command: 'create', taskId: 'SIM-060', args: { title: 'Task', priority: 'P1', dependsOn: null } });
    const createWithNullScope = request({ command: 'create', taskId: 'SIM-060', args: { title: 'Task', priority: 'P1', scope: null } });
    const completeWithNullOutstanding = request({ command: 'complete', args: { evidence: 'Verified.', outstanding: null } });
    expect(() => validateRequest(createWithNullDependencies, createWithNullDependencies.requestId)).toThrow(/array/);
    expect(() => validateRequest(createWithNullScope, createWithNullScope.requestId)).toThrow(/array/);
    expect(() => validateRequest(completeWithNullOutstanding, completeWithNullOutstanding.requestId)).toThrow(/array/);
  });
  it('accepts only a full commit SHA for committed-path recording and forwards the dedicated command', () => {
    const base = '3577fefb6a521488824490e35c3cac011430c38c';
    const record = request({ command: 'record-committed', taskId: 'SIM-050', args: { base } });
    expect(buildControllerArgs(validateRequest(record, record.requestId))).toEqual([
      'record-committed', 'SIM-050', '--base', base
    ]);
    expect(() => validateRequest(request({ command: 'record-committed', taskId: 'SIM-050', args: { base: 'abc' } }), 'req-20261230-001')).toThrow(/40-character commit SHA/);
    const register = { activeTaskId: 'SIM-050', tasks: [{ id: 'SIM-050', status: 'active' }] };
    expect(() => assertTaskTarget(record, register)).not.toThrow();
  });
  it('validates and forwards owner-authorized task archive compaction', () => {
    const archive = request({
      command: 'archive',
      taskId: 'SIM-065',
      args: {
        ids: ['SIM-001', 'SIM-043', 'SIM-064'],
        reason: 'Completed and superseded tasks are retained in the audit archive.',
        supersededIds: ['SIM-043']
      }
    });
    expect(buildControllerArgs(validateRequest(archive, archive.requestId))).toEqual([
      'archive', 'SIM-065', '--ids', 'SIM-001;SIM-043;SIM-064',
      '--reason', 'Completed and superseded tasks are retained in the audit archive.',
      '--superseded-ids', 'SIM-043'
    ]);
    expect(() => validateRequest({ ...archive, args: { ...archive.args, supersededIds: ['SIM-002'] } }, archive.requestId))
      .toThrow(/must be included/);
    expect(() => validateRequest({ ...archive, args: { ...archive.args, ids: ['SIM-9999'] } }, archive.requestId))
      .toThrow(/invalid value/);
    expect(() => assertTaskTarget(archive, {
      activeTaskId: 'SIM-065',
      tasks: [{ id: 'SIM-065', status: 'active' }]
    })).not.toThrow();
  });
  it('validates and forwards historical task archive reconstruction', () => {
    const archive = request({
      command: 'archive-history',
      taskId: 'SIM-065',
      args: {
        ids: ['SIM-001', 'SIM-043'],
        reason: 'Rebuild the archive from the pre-compaction register.',
        source: '8aea119cc241ff1cd86dce08feaabf3611987e96',
        supersededIds: ['SIM-043']
      }
    });
    expect(buildControllerArgs(validateRequest(archive, archive.requestId))).toEqual([
      'archive-history', 'SIM-065', '--ids', 'SIM-001;SIM-043',
      '--reason', 'Rebuild the archive from the pre-compaction register.',
      '--source', '8aea119cc241ff1cd86dce08feaabf3611987e96',
      '--superseded-ids', 'SIM-043'
    ]);
    expect(() => validateRequest({ ...archive, args: { ...archive.args, source: 'short' } }, archive.requestId))
      .toThrow(/full 40-character commit SHA/);
  });
  it('validates and forwards owner-authorized task scope amendments', () => {
    const amendment = request({
      command: 'amend-scope',
      taskId: 'SIM-063',
      args: {
        add: ['tests/unit/discovery-taxonomy.test.ts', 'tests/unit/vercel/marketplace-discovery-tiles.test.mjs'],
        reason: 'Include required discovery resilience verification suites.'
      }
    });
    expect(buildControllerArgs(validateRequest(amendment, amendment.requestId))).toEqual([
      'amend-scope', 'SIM-063', '--add',
      'tests/unit/discovery-taxonomy.test.ts;tests/unit/vercel/marketplace-discovery-tiles.test.mjs',
      '--reason', 'Include required discovery resilience verification suites.'
    ]);
    expect(() => validateRequest({ ...amendment, args: { add: ['../outside'], reason: 'Unsafe path.' } }, amendment.requestId))
      .toThrow(/invalid value/);
    expect(() => validateRequest({ ...amendment, args: { add: ['tests/a'], reason: '' } }, amendment.requestId))
      .toThrow(/args.reason/);
    expect(() => assertTaskTarget(amendment, {
      activeTaskId: null,
      tasks: [{ id: 'SIM-063', status: 'paused' }]
    })).not.toThrow();
    expect(() => assertTaskTarget(amendment, {
      activeTaskId: 'SIM-063',
      tasks: [{ id: 'SIM-063', status: 'active' }]
    })).toThrow(/queued or paused/);
  });
  it('requires explicit approval before forwarding the implementation approval flag', () => {
    const plan = request({ args: { evidence: 'Plan approved.', approved: true } });
    expect(buildControllerArgs(validateRequest(plan, plan.requestId))).toEqual(['advance', 'SIM-059', '--evidence', 'Plan approved.', '--approved']);
    expect(() => validateRequest(request({ args: { evidence: 'Plan.', approved: false } }), 'req-20261230-001')).toThrow(/only be true/);
  });
  it('validates create requests with bounded dependency and scope arrays', () => {
    const create = request({ command: 'create', taskId: 'SIM-060', args: { title: 'New task', priority: 'P1', dependsOn: ['SIM-059'], scope: ['src/features'] } });
    expect(buildControllerArgs(validateRequest(create, create.requestId))).toEqual(['create', 'SIM-060', 'New task', '--priority', 'P1', '--depends-on', 'SIM-059', '--scope', 'src/features']);
    expect(() => validateRequest({ ...create, args: { ...create.args, scope: ['../outside'] } }, create.requestId)).toThrow(/invalid value/);
  });
  it('maps completion, verification and pause commands to argument arrays', () => {
    const complete = request({ command: 'complete', args: { evidence: 'All checks passed.', outstanding: ['Follow-up one'] } });
    expect(buildControllerArgs(validateRequest(complete, complete.requestId))).toEqual(['complete', 'SIM-059', '--evidence', 'All checks passed.', '--outstanding', 'Follow-up one']);
    const check = request({ command: 'record-check', args: { name: 'CI', status: 'passed', details: 'Workflow passed.' } });
    expect(buildControllerArgs(validateRequest(check, check.requestId))).toEqual(['record-check', 'SIM-059', '--name', 'CI', '--status', 'passed', '--details', 'Workflow passed.']);
    const pause = request({ command: 'pause', args: { reason: 'Waiting for approval.' } });
    expect(buildControllerArgs(validateRequest(pause, pause.requestId))).toEqual(['pause', 'SIM-059', '--reason', 'Waiting for approval.']);
  });
});
describe('remote task request source and authorization', () => {
  it('selects one added or modified request from the exact pushed commit diff', () => {
    expect(selectRequestPath({ eventName: 'push', changes: [{ status: 'A', file: 'task-requests/inbox/req-20261230-001.json' }] })).toBe('task-requests/inbox/req-20261230-001.json');
    expect(selectRequestPath({ eventName: 'push', changes: [{ status: 'M', file: 'task-requests/inbox/req-20261230-001.json' }] })).toBe('task-requests/inbox/req-20261230-001.json');
  });
  it('rejects mixed commits, multiple files, deletions and non-request paths', () => {
    expect(() => selectRequestPath({ eventName: 'push', changes: [{ status: 'A', file: 'task-requests/inbox/req-20261230-001.json' }, { status: 'M', file: 'src/app.tsx' }] })).toThrow(/exactly one request file/);
    expect(() => selectRequestPath({ eventName: 'push', changes: [{ status: 'D', file: 'task-requests/inbox/req-20261230-001.json' }] })).toThrow(/add or modify/);
    expect(() => selectRequestPath({ eventName: 'push', changes: [{ status: 'M', file: 'README.md' }] })).toThrow(/add or modify/);
  });

  it('requires task-specific commands to target the actual lifecycle task', () => {
    const activeRegister = { activeTaskId: 'SIM-059', tasks: [{ id: 'SIM-059', status: 'active' }, { id: 'SIM-050', status: 'queued' }] };
    expect(() => assertTaskTarget(request(), activeRegister)).not.toThrow();
    expect(() => assertTaskTarget(request({ taskId: 'SIM-050' }), activeRegister)).toThrow(/currently active task/);
    expect(() => assertTaskTarget(request({ command: 'activate', taskId: 'SIM-059', args: {} }), activeRegister)).toThrow(/queued task/);
    expect(() => assertTaskTarget(request({ command: 'resume', taskId: 'SIM-050', args: {} }), activeRegister)).toThrow(/paused task/);
    expect(() => assertTaskTarget(request({ command: 'create', taskId: 'SIM-059', args: { title: 'Duplicate', priority: 'P1' } }), activeRegister)).toThrow(/already exists/);
  });

  it('rejects non-owner actors, other repositories and every branch except the work branch', () => {
    expect(() => assertRequestContext({ actor: 'contributor', owner: 'Yothabo', repository: 'Yothabo/simatu', ref: 'refs/heads/codex/simatu-work' })).toThrow(/Only the repository owner/);
    expect(() => assertRequestContext({ actor: 'Yothabo', owner: 'Yothabo', repository: 'other/repo', ref: 'refs/heads/codex/simatu-work' })).toThrow(/restricted to/);
    for (const branch of ['refs/heads/main', 'refs/heads/beta', 'refs/heads/other']) expect(() => assertRequestContext({ actor: 'Yothabo', owner: 'Yothabo', repository: 'Yothabo/simatu', ref: branch })).toThrow(/restricted to refs/);
    expect(() => assertRequestContext({ actor: 'Yothabo', owner: 'Yothabo', repository: 'Yothabo/simatu', ref: 'refs/heads/codex/simatu-work' })).not.toThrow();
  });
});

describe('remote task request scope accounting', () => {
  const register = {
    activeTaskId: 'SIM-059',
    tasks: [{ id: 'SIM-059', status: 'active', scope: ['task-requests'], changedFiles: [] }]
  };

  it('excludes only valid inbox/archive request artifacts from source task scope', () => {
    expect(validateTaskChanges(register, [
      'task-requests/inbox/req-20261230-001.json',
      'task-requests/processed/req-20261230-001.json',
      'task-requests/inbox/.gitkeep',
      'task-requests/processed/.gitkeep'
    ])).toEqual([]);
  });

  it('does not exempt arbitrary files under task-requests from scope recording', () => {
    expect(validateTaskChanges(register, ['task-requests/inbox/unsafe.mjs'])).toContain(
      'Changed file is not recorded in the active task: task-requests/inbox/unsafe.mjs'
    );
  });
});


function fixtureGit(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.error || result.status !== 0) {
    throw new Error((result.stderr || result.error?.message || 'git command failed').trim());
  }
  return result.stdout.trim();
}

function createProcessorFixture({ command = 'checkpoint', taskId = 'SIM-059', args: requestArgs } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'simatu-remote-task-'));
  const cwd = path.join(root, 'repo');
  const remote = path.join(root, 'remote.git');
  fs.mkdirSync(cwd, { recursive: true });
  fixtureGit(root, ['init', '--bare', remote]);
  fixtureGit(cwd, ['init', '-b', 'codex/simatu-work']);
  fixtureGit(cwd, ['config', 'user.name', 'Task Processor Test']);
  fixtureGit(cwd, ['config', 'user.email', 'task-processor-test@example.invalid']);
  fs.mkdirSync(path.join(cwd, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(cwd, 'tasks'), { recursive: true });
  fs.mkdirSync(path.join(cwd, 'task-requests', 'inbox'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'scripts', 'task-controller.mjs'), '// Stubbed by the processor transaction test.\n');
  fs.writeFileSync(path.join(cwd, 'tasks', 'register.json'), JSON.stringify({
    activeTaskId: taskId,
    tasks: [{ id: taskId, status: 'active' }]
  }, null, 2) + '\n');
  fixtureGit(cwd, ['add', '.']);
  fixtureGit(cwd, ['commit', '-m', 'test fixture baseline']);
  const before = fixtureGit(cwd, ['rev-parse', 'HEAD']);
  fixtureGit(cwd, ['remote', 'add', 'origin', remote]);
  fixtureGit(cwd, ['push', '-u', 'origin', 'codex/simatu-work']);

  const requestId = 'req-20261230-006';
  const requestPath = 'task-requests/inbox/' + requestId + '.json';
  fs.writeFileSync(path.join(cwd, requestPath), JSON.stringify({
    version: 1,
    requestId,
    command,
    taskId,
    args: typeof requestArgs === 'function' ? requestArgs({ before }) : (requestArgs || { note: 'Exercise remote processor transaction semantics.' })
  }, null, 2) + '\n');
  fixtureGit(cwd, ['add', requestPath]);
  fixtureGit(cwd, ['commit', '-m', 'submit processor transaction test request']);
  const after = fixtureGit(cwd, ['rev-parse', 'HEAD']);
  fixtureGit(cwd, ['push', 'origin', 'codex/simatu-work']);

  const eventPath = path.join(root, 'event.json');
  fs.writeFileSync(eventPath, JSON.stringify({ before, after }));
  const env = {
    GITHUB_ACTOR: 'Yothabo',
    GITHUB_REPOSITORY_OWNER: 'Yothabo',
    GITHUB_REPOSITORY: 'Yothabo/simatu',
    GITHUB_REF: 'refs/heads/codex/simatu-work',
    GITHUB_EVENT_NAME: 'push',
    GITHUB_EVENT_PATH: eventPath,
    GITHUB_RUN_ID: '987654321',
    GITHUB_SERVER_URL: 'https://github.com'
  };
  return { root, cwd, remote, requestId, requestPath, before, after, env };
}

function processorTestRunner(failureAt, controllerCalls = []) {
  return (command, args, cwd, label) => {
    if (command === 'git') {
      if (args[0] === 'push' && failureAt === 'push') {
        throw new Error('Simulated processed-commit push failure.');
      }
      const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
      if (result.error || result.status !== 0) {
        throw new Error(label + ' failed: ' + (result.stderr || result.error?.message || result.status));
      }
      return;
    }
    if (command === process.execPath) {
      controllerCalls.push(args);
      if (failureAt === 'controller') throw new Error('Simulated task-controller failure.');
      return;
    }
    if (command === 'npm' && args[0] === 'run' && args[1] === 'task:test' && failureAt === 'task-tests') {
      throw new Error('Simulated unit-test failure.');
    }
    if (command === 'npm' || command === 'npx') return;
    throw new Error('Unexpected command in processor test: ' + command);
  };
}

describe('remote task request transaction semantics', () => {
  it.each(['controller', 'task-tests'])('retains the committed inbox request when %s execution fails', (failureAt) => {
    const fixture = createProcessorFixture();
    try {
      expect(() => processTaskRequest({
        cwd: fixture.cwd,
        env: fixture.env,
        runCommand: processorTestRunner(failureAt)
      })).toThrow(/Simulated/);
      expect(fs.existsSync(path.join(fixture.cwd, fixture.requestPath))).toBe(true);
      expect(fs.existsSync(path.join(fixture.cwd, 'task-requests', 'processed', fixture.requestId + '.json'))).toBe(false);
      expect(fixtureGit(fixture.cwd, ['rev-parse', 'HEAD'])).toBe(fixture.after);
      expect(fixtureGit(fixture.remote, ['rev-parse', 'refs/heads/codex/simatu-work'])).toBe(fixture.after);
      const remoteRequest = fixtureGit(fixture.cwd, ['--git-dir', fixture.remote, 'show', 'refs/heads/codex/simatu-work:' + fixture.requestPath]);
      expect(JSON.parse(remoteRequest).requestId).toBe(fixture.requestId);
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  });

  it('forwards record-committed through the controller and archives it only after verification', () => {
    const fixture = createProcessorFixture({
      command: 'record-committed',
      taskId: 'SIM-060',
      args: ({ before }) => ({ base: before })
    });
    const controllerCalls = [];
    try {
      processTaskRequest({
        cwd: fixture.cwd,
        env: fixture.env,
        runCommand: processorTestRunner(null, controllerCalls)
      });
      expect(controllerCalls).toHaveLength(1);
      expect(controllerCalls[0].slice(1)).toEqual([
        'record-committed', 'SIM-060', '--base', fixture.before
      ]);
      const archivePath = path.join(fixture.cwd, 'task-requests', 'processed', fixture.requestId + '.json');
      expect(fs.existsSync(path.join(fixture.cwd, fixture.requestPath))).toBe(false);
      expect(fs.existsSync(archivePath)).toBe(true);
      expect(JSON.parse(fs.readFileSync(archivePath, 'utf8')).command).toBe('record-committed');
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  });

  it('retains the remote inbox request when the processed commit cannot be pushed', () => {
    const fixture = createProcessorFixture();
    try {
      expect(() => processTaskRequest({
        cwd: fixture.cwd,
        env: fixture.env,
        runCommand: processorTestRunner('push')
      })).toThrow(/push failure/);
      expect(fixtureGit(fixture.remote, ['rev-parse', 'refs/heads/codex/simatu-work'])).toBe(fixture.after);
      const remoteRequest = fixtureGit(fixture.cwd, ['--git-dir', fixture.remote, 'show', 'refs/heads/codex/simatu-work:' + fixture.requestPath]);
      expect(JSON.parse(remoteRequest).requestId).toBe(fixture.requestId);
      expect(() => fixtureGit(fixture.cwd, ['--git-dir', fixture.remote, 'show', 'refs/heads/codex/simatu-work:task-requests/processed/' + fixture.requestId + '.json']))
        .toThrow();
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  });

  it('treats duplicate delivery of an already archived request as an idempotent no-op', () => {
    const fixture = createProcessorFixture();
    const controllerCalls = [];
    try {
      processTaskRequest({
        cwd: fixture.cwd,
        env: fixture.env,
        runCommand: processorTestRunner(null, controllerCalls)
      });
      const headAfterFirstRun = fixtureGit(fixture.cwd, ['rev-parse', 'HEAD']);
      const remoteAfterFirstRun = fixtureGit(fixture.remote, ['rev-parse', 'refs/heads/codex/simatu-work']);
      const result = processTaskRequest({
        cwd: fixture.cwd,
        env: fixture.env,
        runCommand: processorTestRunner(null, controllerCalls)
      });
      expect(result).toEqual({ status: 'already-processed', requestId: fixture.requestId });
      expect(controllerCalls).toHaveLength(1);
      expect(fixtureGit(fixture.cwd, ['rev-parse', 'HEAD'])).toBe(headAfterFirstRun);
      expect(fixtureGit(fixture.remote, ['rev-parse', 'refs/heads/codex/simatu-work'])).toBe(remoteAfterFirstRun);
      expect(fs.existsSync(path.join(fixture.cwd, fixture.requestPath))).toBe(false);
      expect(fs.existsSync(path.join(fixture.cwd, 'task-requests', 'processed', fixture.requestId + '.json'))).toBe(true);
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  });

  it('archives and pushes a successful request only after every verification command passes', () => {
    const fixture = createProcessorFixture();
    try {
      processTaskRequest({
        cwd: fixture.cwd,
        env: fixture.env,
        runCommand: processorTestRunner(null)
      });
      const archivePath = path.join(fixture.cwd, 'task-requests', 'processed', fixture.requestId + '.json');
      expect(fs.existsSync(path.join(fixture.cwd, fixture.requestPath))).toBe(false);
      expect(fs.existsSync(archivePath)).toBe(true);
      const archive = JSON.parse(fs.readFileSync(archivePath, 'utf8'));
      expect(archive.processed).toMatchObject({
        status: 'success',
        actor: 'Yothabo',
        workflowRunId: '987654321',
        workflowRunUrl: 'https://github.com/Yothabo/simatu/actions/runs/987654321'
      });
      expect(fixtureGit(fixture.remote, ['rev-parse', 'refs/heads/codex/simatu-work']))
        .toBe(fixtureGit(fixture.cwd, ['rev-parse', 'HEAD']));
      expect(fixtureGit(fixture.cwd, ['status', '--porcelain'])).toBe('');
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  });
});
