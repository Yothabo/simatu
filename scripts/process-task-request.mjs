import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REQUEST_DIRECTORY = 'task-requests/inbox';
export const PROCESSED_DIRECTORY = 'task-requests/processed';
const REPOSITORY = 'Yothabo/simatu';
const AUTHORIZED_BRANCH = 'codex/simatu-work';
const TASK_CONTROLLER = path.join('scripts', 'task-controller.mjs');
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{5,47}$/;
const TASK_PATTERN = /^SIM-\d{3}$/;

function plainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function exactKeys(value, allowed, label) {
  const unknown = Object.keys(value).filter(key => !allowed.includes(key));
  if (unknown.length) throw new Error(label + ' contains unsupported field(s): ' + unknown.join(', ') + '.');
}
function textValue(value, label, maxLength, { allowSemicolon = true } = {}) {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength || value.trim() !== value
    || /[\u0000-\u001f\u007f]/.test(value) || (!allowSemicolon && value.includes(';'))) {
    throw new Error(label + ' must be a trimmed, non-empty string of at most ' + maxLength + ' characters without control characters or forbidden separators.');
  }
  return value;
}
function stringList(value, label, pattern, maxItems, maxLength) {
  if (!Array.isArray(value) || value.length > maxItems) throw new Error(label + ' must be an array with at most ' + maxItems + ' entries.');
  const result = value.map((item, index) => {
    const entry = textValue(item, label + '[' + index + ']', maxLength, { allowSemicolon: false });
    if (!pattern.test(entry)) throw new Error(label + '[' + index + '] has an invalid value.');
    return entry;
  });
  if (new Set(result).size !== result.length) throw new Error(label + ' must not contain duplicates.');
  return result;
}
export function validateRequest(value, expectedId) {
  if (!plainObject(value)) throw new Error('Request must be a JSON object.');
  exactKeys(value, ['version', 'requestId', 'command', 'taskId', 'args'], 'Request');
  if (value.version !== 1) throw new Error('Request version must be 1.');
  if (typeof value.requestId !== 'string' || !ID_PATTERN.test(value.requestId) || value.requestId !== expectedId) {
    throw new Error('Request ID must match the inbox filename and the supported lowercase ID format.');
  }
  if (!['create', 'activate', 'amend-scope', 'archive', 'archive-history', 'advance', 'checkpoint', 'record-committed', 'record-check', 'review-diff', 'pause', 'resume', 'block', 'complete'].includes(value.command)) {
    throw new Error('Unsupported task command.');
  }
  if (typeof value.taskId !== 'string' || !TASK_PATTERN.test(value.taskId)) throw new Error('taskId must use the SIM-NNN format.');
  if (!plainObject(value.args)) throw new Error('args must be a JSON object.');
  const args = value.args;
  const schemas = {
    create: ['title', 'priority', 'dependsOn', 'scope'], activate: [], 'amend-scope': ['add', 'reason'], archive: ['ids', 'reason', 'supersededIds'], 'archive-history': ['ids', 'reason', 'source', 'supersededIds'], advance: ['evidence', 'approved'],
    checkpoint: ['note'], 'record-committed': ['base'], 'record-check': ['name', 'status', 'details'], 'review-diff': ['confirmed'],
    pause: ['reason'], resume: [], block: ['reason'], complete: ['evidence', 'outstanding']
  };
  exactKeys(args, schemas[value.command], 'args');
  switch (value.command) {
    case 'create':
      textValue(args.title, 'args.title', 160);
      if (!['P0', 'P1', 'P2'].includes(args.priority)) throw new Error('args.priority must be P0, P1 or P2.');
      if (args.dependsOn !== undefined) stringList(args.dependsOn, 'args.dependsOn', TASK_PATTERN, 20, 7);
      if (args.scope !== undefined) {
        const scopePaths = stringList(args.scope, 'args.scope', /^[A-Za-z0-9_./-]+$/, 40, 180);
        if (scopePaths.some(item => item.startsWith('/') || item.split('/').includes('..') || item.endsWith('/'))) throw new Error('args.scope contains an unsafe repository path.');
      }
      break;
    case 'amend-scope':
      const amendmentPaths = stringList(args.add, 'args.add', /^[A-Za-z0-9_./-]+$/, 20, 180);
      if (amendmentPaths.some(item => item.startsWith('/') || item.split('/').includes('..') || item.endsWith('/'))) throw new Error('args.add contains an unsafe repository path.');
      textValue(args.reason, 'args.reason', 2000);
      break;
    case 'archive': case 'archive-history':
      stringList(args.ids, 'args.ids', TASK_PATTERN, 65, 7);
      textValue(args.reason, 'args.reason', 2000);
      if (args.supersededIds !== undefined) {
        stringList(args.supersededIds, 'args.supersededIds', TASK_PATTERN, 65, 7);
        if (args.supersededIds.some(id => !args.ids.includes(id))) throw new Error('args.supersededIds must be included in args.ids.');
      }
      if (value.command === 'archive-history' && (typeof args.source !== 'string' || !/^[a-f0-9]{40}$/i.test(args.source))) throw new Error('args.source must be a full 40-character commit SHA.');
      break;
    case 'advance':
      textValue(args.evidence, 'args.evidence', 5000);
      if (args.approved !== undefined && args.approved !== true) throw new Error('args.approved may only be true when explicitly approving implementation.');
      break;
    case 'checkpoint': textValue(args.note, 'args.note', 1000); break;
    case 'record-committed':
      if (typeof args.base !== 'string' || !/^[a-f0-9]{40}$/i.test(args.base)) throw new Error('args.base must be a full 40-character commit SHA.');
      break;
    case 'record-check':
      textValue(args.name, 'args.name', 120);
      if (!['passed', 'failed', 'not-run'].includes(args.status)) throw new Error('args.status must be passed, failed or not-run.');
      if (args.details !== undefined) textValue(args.details, 'args.details', 2000);
      break;
    case 'review-diff': if (args.confirmed !== true) throw new Error('args.confirmed must be true.'); break;
    case 'pause': case 'block': textValue(args.reason, 'args.reason', 2000); break;
    case 'complete':
      textValue(args.evidence, 'args.evidence', 5000);
      if (args.outstanding !== undefined) stringList(args.outstanding, 'args.outstanding', /^[^;]+$/, 20, 500);
      break;
  }
  return value;
}
export function buildControllerArgs(request) {
  const { command, taskId, args } = request;
  const result = [command];
  if (command === 'create') {
    result.push(taskId, args.title, '--priority', args.priority);
    if (args.dependsOn?.length) result.push('--depends-on', args.dependsOn.join(';'));
    if (args.scope?.length) result.push('--scope', args.scope.join(';'));
    return result;
  }
  result.push(taskId);
  const add = (flag, value) => result.push('--' + flag, String(value));
  switch (command) {
    case 'amend-scope': add('add', args.add.join(';')); add('reason', args.reason); break;
    case 'archive': add('ids', args.ids.join(';')); add('reason', args.reason); if (args.supersededIds?.length) add('superseded-ids', args.supersededIds.join(';')); break;
    case 'archive-history': add('ids', args.ids.join(';')); add('reason', args.reason); add('source', args.source); if (args.supersededIds?.length) add('superseded-ids', args.supersededIds.join(';')); break;
    case 'advance': add('evidence', args.evidence); if (args.approved === true) result.push('--approved'); break;
    case 'checkpoint': add('note', args.note); break;
    case 'record-committed': add('base', args.base); break;
    case 'record-check': add('name', args.name); add('status', args.status); if (args.details !== undefined) add('details', args.details); break;
    case 'review-diff': result.push('--confirmed'); break;
    case 'pause': case 'block': add('reason', args.reason); break;
    case 'complete': add('evidence', args.evidence); if (args.outstanding?.length) add('outstanding', args.outstanding.join(';')); break;
  }
  return result;
}
export function selectRequestPath({ eventName, changes }) {
  if (eventName !== 'push' || !Array.isArray(changes)) throw new Error('Only push events can process task requests.');
  if (changes.length !== 1) throw new Error('Submit exactly one request file in a request-only commit.');
  const [{ status, file }] = changes;
  const prefix = REQUEST_DIRECTORY + '/';
  const requestId = typeof file === 'string' && file.startsWith(prefix) && file.endsWith('.json')
    ? file.slice(prefix.length, -'.json'.length) : '';
  if (!ID_PATTERN.test(requestId) || !['A', 'M'].includes(status)) {
    throw new Error('Push must add or modify exactly one valid request file under task-requests/inbox/.');
  }
  return file;
}

export function assertTaskTarget(request, register) {
  const target = register.tasks.find(task => task.id === request.taskId);
  if (request.command === 'create') {
    if (target) throw new Error('Task ID already exists: ' + request.taskId);
    return;
  }
  if (!target) throw new Error('Target task does not exist: ' + request.taskId);
  if (request.command === 'activate' && target.status !== 'queued') throw new Error('Only a queued task can be activated: ' + request.taskId);
  if (request.command === 'resume' && target.status !== 'paused') throw new Error('Only a paused task can be resumed: ' + request.taskId);
  if (request.command === 'amend-scope' && !['queued', 'paused'].includes(target.status)) throw new Error('Scope amendments require a queued or paused task: ' + request.taskId);
  if (['archive', 'archive-history', 'advance', 'record-committed', 'record-check', 'review-diff', 'pause', 'block', 'complete'].includes(request.command)
    && (register.activeTaskId !== request.taskId || target.status !== 'active')) {
    throw new Error('This command must target the currently active task: ' + request.taskId);
  }
}

export function assertRequestContext({ actor, owner, repository, ref }) {
  if (!actor || !owner || actor.toLowerCase() !== owner.toLowerCase()) throw new Error('Only the repository owner may submit or dispatch task requests.');
  if (repository?.toLowerCase() !== REPOSITORY.toLowerCase()) throw new Error('Task requests are restricted to ' + REPOSITORY + '.');
  if (ref !== 'refs/heads/' + AUTHORIZED_BRANCH) throw new Error('Task requests are restricted to refs/heads/' + AUTHORIZED_BRANCH + '.');
}
function run(command, args, cwd, label) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(label + ' failed with exit code ' + result.status + '.');
}
function git(args, cwd, label = 'git ' + args[0], runCommand = run) { runCommand('git', args, cwd, label); }
export function processTaskRequest({ cwd = process.cwd(), env = process.env, runCommand = run } = {}) {
  assertRequestContext({ actor: env.GITHUB_ACTOR, owner: env.GITHUB_REPOSITORY_OWNER, repository: env.GITHUB_REPOSITORY, ref: env.GITHUB_REF });
  const branch = spawnSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8' });
  if (branch.status !== 0 || branch.stdout.trim() !== AUTHORIZED_BRANCH) throw new Error('Refusing to process requests outside ' + AUTHORIZED_BRANCH + '.');
  const gitCommand = (args, label) => git(args, cwd, label, runCommand);
  const eventPayload = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  if (!/^[a-f0-9]{40}$/.test(eventPayload.before || '') || !/^[a-f0-9]{40}$/.test(eventPayload.after || '')) {
    throw new Error('Push event must include valid before and after commit SHAs.');
  }
  const diff = spawnSync('git', ['diff', '--name-status', eventPayload.before, eventPayload.after], { cwd, encoding: 'utf8' });
  if (diff.status !== 0) throw new Error('Unable to inspect the request commit diff.');
  const changes = (diff.stdout.trim() ? diff.stdout.trim().split(String.fromCharCode(10)) : []).filter(Boolean).map(line => {
    const [status, ...paths] = line.split(String.fromCharCode(9));
    return { status, file: paths[paths.length - 1] };
  });
  const requestPath = selectRequestPath({ eventName: env.GITHUB_EVENT_NAME, changes });
  const requestAbsolute = path.resolve(cwd, requestPath);
  if (!requestAbsolute.startsWith(path.resolve(cwd) + path.sep)) throw new Error('Request path escapes the repository.');
  const requestId = path.basename(requestPath, '.json');
  const processedPath = PROCESSED_DIRECTORY + '/' + requestId + '.json';
  const archivedAbsolute = path.join(cwd, processedPath);
  if (fs.existsSync(archivedAbsolute)) {
    const original = spawnSync('git', ['show', eventPayload.after + ':' + requestPath], { cwd, encoding: 'utf8' });
    if (original.status !== 0 || original.stdout.length > 16 * 1024) {
      throw new Error('Unable to verify the original committed request for archived ID ' + requestId + '.');
    }
    const originalRequest = validateRequest(JSON.parse(original.stdout), requestId);
    const archived = JSON.parse(fs.readFileSync(archivedAbsolute, 'utf8'));
    const sameRequest = ['version', 'requestId', 'command', 'taskId', 'args']
      .every(key => JSON.stringify(archived[key]) === JSON.stringify(originalRequest[key]));
    if (!sameRequest || archived.processed?.status !== 'success') {
      throw new Error('Archived request does not match the original successful request: ' + requestId);
    }
    process.stdout.write('Request ' + requestId + ' was already processed successfully; duplicate delivery is an idempotent no-op.\\n');
    return { status: 'already-processed', requestId };
  }
  const stat = fs.lstatSync(requestAbsolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Request must be a regular tracked file.');
  if (stat.size > 16 * 1024) throw new Error('Request file exceeds the 16 KiB size limit.');
  const request = validateRequest(JSON.parse(fs.readFileSync(requestAbsolute, 'utf8')), requestId);
  const tracked = spawnSync('git', ['ls-files', '--error-unmatch', '--', requestPath], { cwd, encoding: 'utf8', stdio: 'ignore' });
  if (tracked.status !== 0) throw new Error('Request file must already be committed to the authorized branch.');
  gitCommand(['restore', '--source=HEAD', '--staged', '--worktree', '--', requestPath], 'Restore committed request file');
  const status = spawnSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' });
  if (status.status !== 0 || status.stdout.trim()) throw new Error('Working tree must be clean before task-controller execution.');
  const register = JSON.parse(fs.readFileSync(path.join(cwd, 'tasks/register.json'), 'utf8'));
  assertTaskTarget(request, register);
  runCommand(process.execPath, [path.join(cwd, TASK_CONTROLLER), ...buildControllerArgs(request)], cwd, 'Task controller');
  const checks = [
    ['git', ['diff', '--check'], 'Whitespace diff check'],
    ['npm', ['run', 'task:validate'], 'Task register validation'],
    ['npm', ['run', 'task:guard'], 'Task scope guard'],
    ['npm', ['run', 'task:test'], 'Task-controller and remote-processor regression tests']
  ];
  for (const [command, args, label] of checks) runCommand(command, args, cwd, label);
  const archive = { ...request, processed: {
    status: 'success', processedAt: new Date().toISOString(), actor: env.GITHUB_ACTOR,
    workflowRunId: env.GITHUB_RUN_ID || null,
    workflowRunUrl: env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY && env.GITHUB_RUN_ID
      ? env.GITHUB_SERVER_URL + '/' + env.GITHUB_REPOSITORY + '/actions/runs/' + env.GITHUB_RUN_ID : null
  }};
  fs.mkdirSync(path.dirname(path.join(cwd, processedPath)), { recursive: true });
  fs.writeFileSync(path.join(cwd, processedPath), JSON.stringify(archive, null, 2) + '\n');
  fs.unlinkSync(requestAbsolute);
  const stagedPaths = ['tasks/register.json', requestPath, processedPath];
  if (fs.existsSync(path.join(cwd, 'tasks', 'archive.json'))) stagedPaths.push('tasks/archive.json');
  gitCommand(['add', '--', ...stagedPaths], 'Stage processed task request and task archive');
  gitCommand(['config', 'user.name', 'github-actions[bot]'], 'Configure bot name');
  gitCommand(['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com'], 'Configure bot email');
  gitCommand(['commit', '-m', 'chore(tasks): process remote request ' + requestId], 'Commit processed task request');
  gitCommand(['push', 'origin', 'HEAD:refs/heads/' + AUTHORIZED_BRANCH], 'Push processed task request');
  const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' });
  process.stdout.write('Processed request ' + requestId + ' on ' + AUTHORIZED_BRANCH + ' at ' + commit.stdout.trim() + '.\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { processTaskRequest(); }
  catch (error) { process.stderr.write('Remote task request failed: ' + error.message + '\n'); process.exitCode = 1; }
}
