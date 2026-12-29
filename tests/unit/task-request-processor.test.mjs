import { describe, expect, it } from 'vitest';
import { assertRequestContext, buildControllerArgs, selectRequestPath, validateRequest } from '../../scripts/process-task-request.mjs';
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
    expect(() => validateRequest(request({ args: { evidence: 'bad\\nvalue' } }), 'req-20261230-001')).toThrow(/control characters/);
  });  it('rejects null values for optional array fields instead of treating them as omitted', () => {
    const createWithNullDependencies = request({ command: 'create', taskId: 'SIM-060', args: { title: 'Task', priority: 'P1', dependsOn: null } });
    const createWithNullScope = request({ command: 'create', taskId: 'SIM-060', args: { title: 'Task', priority: 'P1', scope: null } });
    const completeWithNullOutstanding = request({ command: 'complete', args: { evidence: 'Verified.', outstanding: null } });
    expect(() => validateRequest(createWithNullDependencies, createWithNullDependencies.requestId)).toThrow(/array/);
    expect(() => validateRequest(createWithNullScope, createWithNullScope.requestId)).toThrow(/array/);
    expect(() => validateRequest(completeWithNullOutstanding, completeWithNullOutstanding.requestId)).toThrow(/array/);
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
