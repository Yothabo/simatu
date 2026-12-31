import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = process.cwd();
const REGISTER = path.join(ROOT, 'tasks', 'register.json');
export const STAGES = ['inspect', 'assess', 'plan', 'implement', 'verify'];
const STANDING_TASK_ID = 'SIM-UI';

function isStandingTask(task) { return task?.taskType === 'standing'; }

const TASK_PRIORITIES = new Set(['P0', 'P1', 'P2']);

export function resolveDelegatedTask(task, tasks, deferredPaths = []) {
  if (!task || !Array.isArray(tasks)) return null;
  // Preserve the historical SIM-050/SIM-060 reconciliation contract.
  if (task.id === 'SIM-050' && deferredPaths.length === 0) {
    return tasks.find(candidate => candidate.id === 'SIM-060') || null;
  }
  if (!Array.isArray(deferredPaths) || deferredPaths.length === 0) return null;
  const contains = (scope, file) => Array.isArray(scope)
    && scope.some(entry => file === entry || file.startsWith(entry.endsWith('/') ? entry : entry + '/'));
  const candidates = tasks.filter(candidate => candidate.id !== task.id
    && !isStandingTask(candidate)
    && deferredPaths.every(file => contains(candidate.scope, file)));
  if (candidates.length === 1) return candidates[0];
  const recordedOwners = candidates.filter(candidate =>
    deferredPaths.every(file => Array.isArray(candidate.changedFiles) && candidate.changedFiles.includes(file)));
  return recordedOwners.length === 1 ? recordedOwners[0] : null;
}

export function getUnmetDependencies(data, task) {
  return (Array.isArray(task?.dependsOn) ? task.dependsOn : [])
    .map(id => data.tasks.find(candidate => candidate.id === id))
    .filter(dependency => !dependency || dependency.status !== 'complete')
    .map(dependency => dependency
      ? dependency.id + ' (' + dependency.status + ')'
      : 'unknown dependency');
}

export function isUiMaintenancePath(file) {
  const normalized = String(file || '').replace(/\\/g, '/');
  const extension = normalized.toLowerCase().split('.').pop();
  const sourcePresentation = normalized.startsWith('src/')
    && ['tsx', 'jsx', 'css', 'scss', 'sass', 'less', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'jxl', 'avif', 'woff', 'woff2', 'ttf', 'otf'].includes(extension);
  const publicAsset = normalized.startsWith('public/')
    && ['html', 'css', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'jxl', 'avif', 'woff', 'woff2', 'ttf', 'otf', 'ico'].includes(extension);
  const componentTest = normalized.startsWith('tests/unit/') && normalized.includes('.test.')
    && ['tsx', 'jsx'].includes(extension);
  return sourcePresentation || publicAsset || componentTest;
}

function isUiMaintenanceMode() {
  if (['1', 'true'].includes(String(process.env.TASK_UI_MAINTENANCE || '').toLowerCase())) return true;
  try {
    const subject = execFileSync('git', ['log', '-1', '--format=%s'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return subject.toLowerCase().startsWith('[ui-maintenance]');
  } catch { return false; }
}

export function pauseTask(task, reason, snapshot = {}) {
  if (task.status !== 'active' || !STAGES.includes(task.currentStage)) {
    throw new Error('Only an active task at a valid stage can be paused.');
  }
  if (typeof reason !== 'string' || !reason.trim()) {
    throw new Error('Pausing a task requires a non-empty reason.');
  }
  const timestamp = new Date().toISOString();
  const changedFiles = Array.isArray(snapshot.files) ? snapshot.files : [];
  task.checkpoints.push({
    note: 'Pause checkpoint: ' + reason.trim(),
    stage: task.currentStage,
    createdAt: timestamp,
    branch: snapshot.branch || 'unavailable',
    gitStatus: snapshot.status || 'unavailable',
    changedFiles
  });
  task.changedFiles = [...new Set([...(task.changedFiles || []), ...changedFiles])].sort();
  task.pausedState = {
    currentStage: task.currentStage,
    stageRecords: structuredClone(task.stageRecords || {}),
    verification: structuredClone(task.verification || { checks: [] }),
    changedFiles: [...task.changedFiles],
    outstanding: [...(task.outstanding || [])],
    checkpointCount: task.checkpoints.length,
    pausedAt: timestamp,
    reason: reason.trim(),
    branch: snapshot.branch || 'unavailable',
    gitStatus: snapshot.status || 'unavailable'
  };
  task.pauseHistory = [...(task.pauseHistory || []), {
    pausedAt: timestamp,
    stage: task.currentStage,
    reason: reason.trim(),
    branch: snapshot.branch || 'unavailable',
    gitStatus: snapshot.status || 'unavailable',
    changedFiles
  }];
  task.status = 'paused';
  task.pausedAt = timestamp;
  task.updatedAt = timestamp;
  return task;
}

export function resumeTask(data, taskId) {
  if (data.activeTaskId) throw new Error('Task ' + data.activeTaskId + ' is already active.');
  const task = data.tasks.find(item => item.id === taskId && item.status === 'paused');
  if (!task) throw new Error('Paused task not found: ' + taskId);
  const saved = task.pausedState;
  if (!saved || !STAGES.includes(saved.currentStage)) {
    throw new Error('Paused task has no valid saved lifecycle state: ' + taskId);
  }
  const unmetDependencies = getUnmetDependencies(data, task);
  if (unmetDependencies.length) {
    throw new Error('Cannot resume ' + task.id + '; unmet dependencies: ' + unmetDependencies.join(', ') + '.');
  }
  task.currentStage = saved.currentStage;
  task.stageRecords = structuredClone(saved.stageRecords);
  task.verification = structuredClone(saved.verification);
  task.changedFiles = [...saved.changedFiles];
  task.outstanding = [...saved.outstanding];
  task.status = 'active';
  task.resumedAt = new Date().toISOString();
  task.pauseHistory = [...(task.pauseHistory || [])];
  const latestPause = task.pauseHistory[task.pauseHistory.length - 1];
  if (latestPause) latestPause.resumedAt = task.resumedAt;
  delete task.pausedState;
  task.updatedAt = task.resumedAt;
  data.activeTaskId = task.id;
  data.nextTaskId = null;
  return task;
}

export function validateRegister(data) {
  const errors = [];
  if (!data || data.version !== 1 || !Array.isArray(data.tasks)) {
    return ['Register must have version 1 and a tasks array.'];
  }
  const ids = new Set();
  let activeCount = 0;
  let standingCount = 0;
  for (const task of data.tasks) {
    if (!task || typeof task.id !== 'string' || !task.id.trim()) {
      errors.push('Every task requires an ID.');
      continue;
    }
    if (ids.has(task.id)) errors.push('Duplicate task ID: ' + task.id);
    ids.add(task.id);
    if (!['queued', 'active', 'paused', 'complete', 'blocked', 'standing'].includes(task.status)) errors.push('Invalid status for ' + task.id + '.');
    if (task.taskType && !['standard', 'standing'].includes(task.taskType)) errors.push('Invalid taskType for ' + task.id + '.');
    if (isStandingTask(task)) {
      standingCount += 1;
      if (task.id !== STANDING_TASK_ID || task.status !== 'standing' || task.currentStage !== null || task.pausedState) errors.push('Standing task ' + task.id + ' must remain SIM-UI with standing status and no lifecycle stage.');
    } else {
      if (task.status === 'standing') errors.push('Only a standing task may use standing status: ' + task.id + '.');
      if (task.status === 'active') activeCount += 1;
    }
    if (['active', 'paused'].includes(task.status) && !STAGES.includes(task.currentStage)) {
      errors.push('Invalid current stage for ' + task.id + '.');
    }
    if (task.status === 'paused') {
      const saved = task.pausedState;
      if (!saved || !STAGES.includes(saved.currentStage)
        || saved.currentStage !== task.currentStage
        || !saved.stageRecords || typeof saved.stageRecords !== 'object'
        || !Array.isArray(saved.changedFiles)
        || !Array.isArray(saved.outstanding)
        || !saved.verification || !Array.isArray(saved.verification.checks)
        || !Number.isInteger(saved.checkpointCount)) {
        errors.push('Malformed paused state for ' + task.id + '.');
      }
    } else if (task.pausedState) {
      errors.push('Only paused tasks may retain pausedState for ' + task.id + '.');
    }
    if (!task.stageRecords || typeof task.stageRecords !== 'object' || Array.isArray(task.stageRecords)) {
      errors.push('Missing stage records for ' + task.id + '.');
    }
    for (const field of ['checkpoints', 'changedFiles', 'outstanding']) {
      if (!Array.isArray(task[field])) errors.push('Malformed ' + field + ' for ' + task.id + '.');
    }
    if (!task.verification || !Array.isArray(task.verification.checks)) {
      errors.push('Malformed verification checks for ' + task.id + '.');
    }
  }

  const taskById = new Map(data.tasks.map(task => [task.id, task]));
  for (const task of data.tasks) {
    if (task.priority !== undefined && !TASK_PRIORITIES.has(task.priority)) {
      errors.push('Invalid priority for ' + task.id + ': expected P0, P1 or P2.');
    }
    if (task.status === 'queued' && !isStandingTask(task) && !TASK_PRIORITIES.has(task.priority)) {
      errors.push('Queued task ' + task.id + ' requires priority P0, P1 or P2.');
    }
    if (task.dependsOn !== undefined && !Array.isArray(task.dependsOn)) {
      errors.push('Dependencies for ' + task.id + ' must be an array.');
      continue;
    }
    const dependencies = Array.isArray(task.dependsOn) ? task.dependsOn : [];
    if (new Set(dependencies).size !== dependencies.length) {
      errors.push('Duplicate dependencies declared for ' + task.id + '.');
    }
    for (const dependencyId of dependencies) {
      if (typeof dependencyId !== 'string' || !dependencyId.trim()) {
        errors.push('Invalid dependency identifier for ' + task.id + '.');
      } else if (dependencyId === task.id) {
        errors.push('Task ' + task.id + ' cannot depend on itself.');
      } else if (!taskById.has(dependencyId)) {
        errors.push('Unknown dependency ' + dependencyId + ' declared for ' + task.id + '.');
      }
    }
  }

  const visitState = new Map();
  const visitDependency = (taskId, trail = []) => {
    const state = visitState.get(taskId);
    if (state === 'visiting') {
      errors.push('Dependency cycle detected: ' + [...trail, taskId].join(' -> ') + '.');
      return;
    }
    if (state === 'visited') return;
    visitState.set(taskId, 'visiting');
    const task = taskById.get(taskId);
    for (const dependencyId of Array.isArray(task?.dependsOn) ? task.dependsOn : []) {
      if (taskById.has(dependencyId)) visitDependency(dependencyId, [...trail, taskId]);
    }
    visitState.set(taskId, 'visited');
  };
  for (const task of data.tasks) visitDependency(task.id);

  if (activeCount > 1) errors.push('Only one task may be active at a time (standing tasks are excluded).');
  if (standingCount > 1) errors.push('Only one standing task may be registered.');
  if (data.activeTaskId && !data.tasks.some(task => task.id === data.activeTaskId && task.status === 'active')) {
    errors.push('activeTaskId must reference the active task.');
  }
  if (!data.activeTaskId && activeCount !== 0) errors.push('An active task must be referenced by activeTaskId.');
  return errors;
}


export function validateTaskChanges(data, paths, options = {}) {
  function isTaskRequestArtifact(file) {
  const prefixes = ['task-requests/inbox/', 'task-requests/processed/'];
  const prefix = prefixes.find(value => file.startsWith(value));
  if (!prefix) return false;
  const name = file.slice(prefix.length);
  if (name === '.gitkeep') return true;
  if (!name.endsWith('.json')) return false;
  const requestId = name.slice(0, -'.json'.length);
  return /^[a-z0-9][a-z0-9-]{5,47}$/.test(requestId);
}

const changedPaths = [...new Set(paths)].filter(file => file && file !== 'tasks/register.json' && !isTaskRequestArtifact(file));
  if (changedPaths.length === 0) return [];
  if (options.uiMaintenance === true) {
    const standing = data.tasks.find(item => isStandingTask(item) && item.status === 'standing');
    if (!standing) return ['UI maintenance requires the permanent SIM-UI standing task.'];
    const scope = Array.isArray(standing.scope) ? standing.scope : [];
    return changedPaths.filter(file => !scope.some(entry => file === entry || file.startsWith(entry.endsWith('/') ? entry : entry + '/')) || !isUiMaintenancePath(file))
      .map(file => 'UI maintenance mode cannot change non-presentation or out-of-scope file: ' + file);
  }
  const task = data.tasks.find(item => item.id === data.activeTaskId && item.status === 'active' && !isStandingTask(item));
  if (!task) return ['Changed repository files require an active task in tasks/register.json.'];

  const scope = Array.isArray(task.scope) ? task.scope : [];
  const recorded = new Set(Array.isArray(task.changedFiles) ? task.changedFiles : []);
  const errors = [];
  for (const file of changedPaths) {
    const inScope = scope.some(entry => file === entry || file.startsWith(entry.endsWith('/') ? entry : entry + '/'));
    if (!inScope) errors.push('Changed file is outside active task scope: ' + file);
    const planName = file.startsWith('docs/architecture/') ? file.slice('docs/architecture/'.length) : '';
    const planArtifact = task.currentStage === 'plan' && /^SIM-[0-9]{3}_[A-Za-z0-9_-]+[.]md$/.test(planName);
    if (!recorded.has(file) && !planArtifact) errors.push('Changed file is not recorded in the active task: ' + file);
    if (!recorded.has(file) && !planArtifact) errors.push('Changed file is not recorded in the active task: ' + file);
  }
  return errors;
}

export function amendTaskScope(task, additions, reason) {
  if (!task || !['queued', 'paused'].includes(task.status)) throw new Error('Scope amendments are limited to queued or paused tasks.');
  if (!Array.isArray(additions) || additions.length === 0) throw new Error('Scope amendment requires at least one path.');
  if (typeof reason !== 'string' || !reason.trim()) throw new Error('Scope amendment requires a non-empty reason.');
  const validPath = value => typeof value === 'string' && value.trim() === value && value.length <= 180
    && !value.startsWith('/') && !value.split('/').includes('..') && /^[A-Za-z0-9_./-]+$/.test(value) && !value.endsWith('/');
  if (additions.some(value => !validPath(value))) throw new Error('Scope amendment contains an invalid repository-relative path.');
  if (new Set(additions).size !== additions.length) throw new Error('Scope amendment paths must be unique.');
  const existing = Array.isArray(task.scope) ? task.scope : [];
  const added = additions.filter(value => !existing.includes(value));
  task.scope = [...existing, ...added].sort();
  task.scopeAmendments = [...(task.scopeAmendments || []), { added, reason: reason.trim(), amendedAt: new Date().toISOString(), statusAtAmendment: task.status, actor: 'repository-owner' }];
  task.updatedAt = new Date().toISOString();
  return added;
}
export function advanceTask(task, evidence, approved = false, snapshot = {}) {
  if (typeof evidence !== 'string' || !evidence.trim()) {
    throw new Error('Stage advancement requires non-empty evidence.');
  }
  const index = STAGES.indexOf(task.currentStage);
  if (index < 0 || index === STAGES.length - 1) {
    throw new Error('Task is at the final stage; use complete after verification.');
  }
  if (task.currentStage === 'plan' && !approved) {
    throw new Error('Implementation requires explicit owner approval; pass --approved only after authorization.');
  }

  const completedStage = task.currentStage;
  const timestamp = new Date().toISOString();
  const changedFiles = Array.isArray(snapshot.files) ? snapshot.files : [];
  task.stageRecords[completedStage] = {
    evidence: evidence.trim(),
    completedAt: timestamp,
    ...(completedStage === 'plan' ? {
      approvedToImplement: true,
      ...(typeof snapshot.headSha === 'string' && /^[a-f0-9]{40}$/i.test(snapshot.headSha) ? { implementationBaseSha: snapshot.headSha } : {})
    } : {})
  };

  // Every stage transition creates its own durable checkpoint automatically.
  task.checkpoints.push({
    note: 'Automatic checkpoint: ' + completedStage.toUpperCase() + ' completed',
    stage: completedStage,
    createdAt: timestamp,
    branch: snapshot.branch || 'unavailable',
    gitStatus: snapshot.status || 'unavailable',
    changedFiles
  });
  task.changedFiles = [...new Set([...(task.changedFiles || []), ...changedFiles])].sort();
  task.currentStage = STAGES[index + 1];
  task.updatedAt = timestamp;
  return task;
}

export function canComplete(task, verifyEvidence = '') {
  const checks = task.verification?.checks ?? [];
  return task.status === 'active'
    && task.currentStage === 'verify'
    && Boolean((verifyEvidence || task.stageRecords?.verify?.evidence || '').trim())
    && checks.length > 0
    && checks.every(check => check.status === 'passed')
    && task.finalDiffReviewed === true;
}


export function recordCommittedPaths(task, baseSha, runGit = execFileSync, delegatedTask = null, cwd = ROOT) {
  if (!/^[a-f0-9]{40}$/i.test(baseSha || '')) throw new Error('Committed-path recording requires a full 40-character base commit SHA.');
  const implementationWasApproved = task.stageRecords?.plan?.approvedToImplement === true;
  const implementationWasCompleted = task.currentStage === 'implement'
    || (task.currentStage === 'verify' && Boolean(task.stageRecords?.implement));
  if (!implementationWasCompleted || !implementationWasApproved) {
    throw new Error('Committed paths can only be recorded for an implementation with an approved plan.');
  }
  const gitOptions = { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
  const subject = runGit('git', ['show', '-s', '--format=%s', baseSha], gitOptions).trim();
  if (task.id === 'SIM-050' && subject !== 'chore(tasks): approve SIM-050 implementation plan') {
    throw new Error('Base commit must be the recorded SIM-050 implementation approval commit.');
  }
  const recordedBaseline = task.stageRecords.plan.implementationBaseSha;
  if (recordedBaseline && recordedBaseline.toLowerCase() !== baseSha.toLowerCase()) {
    throw new Error('Committed-path base SHA must match the implementation baseline recorded in the approved plan.');
  }
  if (!recordedBaseline) {
    if (task.id !== 'SIM-050' && !/^chore\(tasks\): (?:process remote request req-[a-z0-9-]+|approve .+ implementation plan)$/.test(subject)) {
      throw new Error('Base commit must be a recorded approved-plan or remote task-request processor commit.');
    }
    task.stageRecords.plan.implementationBaseSha = baseSha;
  }
  runGit('git', ['merge-base', '--is-ancestor', baseSha, 'HEAD'], gitOptions);
  const output = runGit('git', ['diff', '--name-only', '-z', baseSha, 'HEAD'], gitOptions);
  const paths = [...new Set(output.split(String.fromCharCode(0)).filter(Boolean))]
    .filter(file => file !== 'tasks/register.json'
      && !file.startsWith('task-requests/inbox/')
      && !file.startsWith('task-requests/processed/'))
    .sort();
  if (!paths.length) throw new Error('No committed implementation paths were found after the approved plan commit.');
  const scope = Array.isArray(task.scope) ? task.scope : [];
  const inTaskScope = file => scope.some(entry => file === entry || file.startsWith(entry.endsWith('/') ? entry : entry + '/'));
  const recordedPaths = paths.filter(inTaskScope);
  const deferredPaths = paths.filter(file => !inTaskScope(file));
  const delegatedTarget = Array.isArray(delegatedTask)
    ? resolveDelegatedTask(task, delegatedTask, deferredPaths)
    : delegatedTask;
  const delegatedScope = Array.isArray(delegatedTarget?.scope) ? delegatedTarget.scope : [];
  const unassigned = deferredPaths.filter(file => !delegatedScope.some(entry => file === entry || file.startsWith(entry.endsWith('/') ? entry : entry + '/')));
  if (unassigned.length) throw new Error('Committed implementation contains paths outside ' + task.id + ' and its explicitly delegated task scope: ' + unassigned.join(', '));
  if (!recordedPaths.length) throw new Error('No committed paths belong to the active task scope.');
  task.changedFiles = [...new Set([...(task.changedFiles || []), ...recordedPaths])].sort();
  task.checkpoints.push({
    note: 'Committed implementation paths recorded from the approved implementation baseline.',
    stage: task.currentStage,
    createdAt: new Date().toISOString(),
    branch: 'codex/simatu-work',
    gitStatus: 'committed range ' + baseSha + '..HEAD',
    changedFiles: recordedPaths,
    ...(deferredPaths.length ? { deferredPaths, deferredToTask: delegatedTarget.id } : {})
  });
  task.updatedAt = new Date().toISOString();
  return recordedPaths;
}

function read() {
  let raw = fs.readFileSync(REGISTER, 'utf8');
  // Recover from the literal backslash-n suffix written by the initial archive writer.
  if (raw.endsWith('\\n')) raw = raw.slice(0, -2);
  return JSON.parse(raw);
}

const ARCHIVE = path.join(ROOT, 'tasks', 'archive.json');

export function archiveTasks(data, taskIds, reason, existingArchive = null, options = {}) {
  if (!Array.isArray(taskIds) || taskIds.length === 0) throw new Error('Archiving requires at least one task ID.');
  if (typeof reason !== 'string' || !reason.trim()) throw new Error('Archiving requires a non-empty reason.');
  if (new Set(taskIds).size !== taskIds.length) throw new Error('Archive task IDs must be unique.');
  const archive = existingArchive || { version: 1, entries: [] };
  if (archive.version !== 1 || !Array.isArray(archive.entries)) throw new Error('Task archive must have version 1 and an entries array.');
  const archivedIds = new Set(archive.entries.map(entry => entry?.task?.id).filter(Boolean));
  const selected = taskIds.map(id => {
    const task = data.tasks.find(item => item.id === id);
    if (!task) throw new Error('Task not found for archival: ' + id);
    if (['active', 'queued', 'standing'].includes(task.status) || isStandingTask(task)) {
      throw new Error('Cannot archive an executable or standing task: ' + id + ' (' + task.status + ').');
    }
    if (task.status === 'paused' && !(options.supersededIds || []).includes(id)) {
      throw new Error('Paused tasks may be archived only when explicitly marked superseded: ' + id + '.');
    }
    if (archivedIds.has(id)) throw new Error('Task is already present in the archive: ' + id);
    return task;
  });
  const selectedIds = new Set(taskIds);
  for (const task of data.tasks) {
    if (selectedIds.has(task.id)) continue;
    const blocking = (task.dependsOn || []).filter(id => selectedIds.has(id)
      && data.tasks.find(candidate => candidate.id === id)?.status !== 'complete');
    if (blocking.length) throw new Error('Cannot archive incomplete dependencies still referenced by live task ' + task.id + ': ' + blocking.join(', ') + '.');
  }
  const timestamp = new Date().toISOString();
  for (const task of selected) {
    archive.entries.push({
      archivedAt: timestamp,
      reason: reason.trim(),
      task: structuredClone(task)
    });
  }
  for (const task of data.tasks) {
    if (selectedIds.has(task.id)) continue;
    task.dependsOn = (task.dependsOn || []).filter(id => !selectedIds.has(id));
  }
  data.tasks = data.tasks.filter(task => !selectedIds.has(task.id));
  if (selectedIds.has(data.activeTaskId)) data.activeTaskId = null;
  data.nextTaskId = data.tasks.find(task => task.status === 'queued')?.id ?? null;
  archive.updatedAt = timestamp;
  return archive;
}

function write(data, archive = null) {
  const errors = validateRegister(data);
  if (errors.length) throw new Error(errors.join('\n'));
  data.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(REGISTER), { recursive: true });
  const temporaryPath = REGISTER + '.tmp';
  fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2) + '\n');
  if (archive) {
    const archiveTemporaryPath = ARCHIVE + '.tmp';
    fs.writeFileSync(archiveTemporaryPath, JSON.stringify(archive, null, 2) + '\n');
    fs.renameSync(archiveTemporaryPath, ARCHIVE);
  }
  fs.renameSync(temporaryPath, REGISTER);
}

function options(args) {
  const result = {};
  for (let index = 0; index < args.length; index += 1) {
    if (!args[index].startsWith('--')) continue;
    const key = args[index].slice(2);
    const value = args[index + 1];
    if (value && !value.startsWith('--')) {
      result[key] = value;
      index += 1;
    } else {
      result[key] = true;
    }
  }
  return result;
}

function required(values, key) {
  if (typeof values[key] !== 'string' || !values[key].trim()) {
    throw new Error('Missing required --' + key + ' value.');
  }
  return values[key].trim();
}

function active(data) {
  const task = data.tasks.find(item => item.id === data.activeTaskId && item.status === 'active');
  if (!task) throw new Error('There is no active task.');
  return task;
}

function gitState() {
  const run = args => {
    try {
      return execFileSync('git', args, {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      }).trim();
    } catch {
      return 'unavailable';
    }
  };
  const status = run(['status', '--short', '--untracked-files=all']);
  const names = [
    run(['diff', '--name-only', 'HEAD']),
    run(['diff', '--name-only', '--cached']),
    run(['ls-files', '--others', '--exclude-standard'])
  ].join('\n');
  return {
    branch: run(['branch', '--show-current']),
    status,
    headSha: run(['rev-parse', 'HEAD']),
    files: [...new Set(names.split('\n').filter(Boolean))].sort()
  };
}


export function changedPaths() {
  // Vercel mutates its build workspace while installing dependencies and
  // writing project metadata. Validate the deployed commit, not those
  // platform-generated working-tree files.
  if (process.env.VERCEL === '1') {
    try {
      const head = execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      }).trim();
      const deployedSha = process.env.VERCEL_GIT_COMMIT_SHA || '';
      if (deployedSha && deployedSha.toLowerCase() !== head.toLowerCase()) {
        throw new Error('Vercel commit metadata does not match the checked-out HEAD.');
      }
      const parent = execFileSync('git', ['rev-parse', 'HEAD^'], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      }).trim();
      return execFileSync('git', ['diff', '--name-only', parent, head], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      }).trim().split('\n').filter(Boolean);
    } catch (error) {
      throw new Error('Unable to validate the Vercel deployment commit: ' + error.message);
    }
  }

  const base = process.env.TASK_DIFF_BASE || '';
  const mode = process.env.TASK_DIFF_MODE || '';
  if (base && !/^0+$/.test(base)) {
    const range = mode === 'pull_request' ? [base + '...HEAD'] : [base, 'HEAD'];
    try {
      return execFileSync('git', ['diff', '--name-only', ...range], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      }).trim().split('\n').filter(Boolean);
    } catch (error) {
      throw new Error('Unable to compare task changes against the CI base commit: ' + error.message);
    }
  }
  return gitState().files;
}

function assertAuthorizedBranch(snapshot) {
  if (snapshot.branch !== 'codex/simatu-work') {
    throw new Error('Refusing task-state mutation on unauthorized or unknown branch: ' + snapshot.branch);
  }
}

function execute(command, args) {
  const data = read();
  const errors = validateRegister(data);
  if (errors.length) throw new Error(errors.join('\n'));
  const values = options(args);

  if (command === 'validate') {
    console.log('Task register structure and lifecycle invariants are valid.');
    return;
  }
  if (command === 'status') {
    const task = data.tasks.find(item => item.id === data.activeTaskId);
    console.log('Active: ' + (task ? task.id + ' — ' + task.title + ' [' + task.currentStage.toUpperCase() + ']' : 'none'));
    for (const item of data.tasks.filter(isStandingTask)) console.log('Standing: ' + item.id + ' — ' + item.title + ' [always open]');
    for (const item of data.tasks) {
      if (item.status !== 'active') {
        const stage = item.status === 'paused' ? ' [' + item.currentStage.toUpperCase() + ']' : '';
        console.log(item.status + ': ' + item.id + ' — ' + item.title + stage);
      }
    }
    console.log('Next queued: ' + (data.tasks.find(item => item.status === 'queued')?.id || 'none'));
    return;
  }
  if (command === 'guard') {
    const changed = changedPaths();
    const changeErrors = validateTaskChanges(data, changed, { uiMaintenance: isUiMaintenanceMode() });
    if (changeErrors.length) throw new Error(changeErrors.join('\\n'));
    console.log('Task scope guard passed for ' + changed.filter(file => file !== 'tasks/register.json').length + ' changed files.');
    return;
  }

  const snapshot = gitState();
  assertAuthorizedBranch(snapshot);

  if (command === 'create') {
    const id = args[0];
    const title = args[1];
    if (!id || !title || title.startsWith('--')) {
      throw new Error('Usage: npm run task:create -- ID "task title" --priority P0|P1|P2 [--depends-on "SIM-001;SIM-002"] [--scope "item;item"]');
    }
    if (data.tasks.some(item => item.id === id)) throw new Error('Task already exists: ' + id);
    if (!TASK_PRIORITIES.has(values.priority)) throw new Error('Task creation requires --priority P0, P1 or P2.');
    data.tasks.push({
      id,
      title,
      taskType: 'standard',
      status: 'queued',
      currentStage: null,
      priority: values.priority,
      dependsOn: (values['depends-on'] || '').split(';').map(item => item.trim()).filter(Boolean),
      scope: (values.scope || '').split(';').map(item => item.trim()).filter(Boolean),
      acceptanceCriteria: [],
      stageRecords: {},
      checkpoints: [],
      changedFiles: [],
      verification: { checks: [] },
      finalDiffReviewed: false,
      outstanding: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    write(data);
    console.log('Created queued task ' + id + '.');
    return;
  }

  if (command === 'archive-history') {
    const ids = required(values, 'ids').split(';').map(item => item.trim()).filter(Boolean);
    const reason = required(values, 'reason');
    const sourceSha = required(values, 'source');
    if (!/^[a-f0-9]{40}$/i.test(sourceSha)) throw new Error('Historical archive source requires a full 40-character commit SHA.');
    execFileSync('git', ['merge-base', '--is-ancestor', sourceSha, 'HEAD'], { cwd: ROOT, stdio: 'ignore' });
    const sourceText = execFileSync('git', ['show', sourceSha + ':tasks/register.json'], { cwd: ROOT, encoding: 'utf8' });
    const sourceData = JSON.parse(sourceText);
    const sourceErrors = validateRegister(sourceData);
    if (sourceErrors.length) throw new Error('Historical source register is invalid: ' + sourceErrors.join('\\n'));
    const existingArchive = fs.existsSync(ARCHIVE)
      ? JSON.parse(fs.readFileSync(ARCHIVE, 'utf8'))
      : { version: 1, entries: [] };
    const historicalData = { version: 1, activeTaskId: null, tasks: sourceData.tasks.filter(item => ids.includes(item.id)) };
    const supersededIds = (values['superseded-ids'] || '').split(';').map(item => item.trim()).filter(Boolean);
    const archive = archiveTasks(historicalData, ids, reason, existingArchive, { supersededIds });
    const ownerTask = active(data);
    ownerTask.changedFiles = [...new Set([...(ownerTask.changedFiles || []), 'tasks/archive.json'])].sort();
    ownerTask.checkpoints.push({
      note: 'Rebuilt the task audit archive from verified historical register ' + sourceSha + '.',
      stage: ownerTask.currentStage,
      createdAt: new Date().toISOString(),
      branch: snapshot.branch,
      gitStatus: snapshot.status,
      changedFiles: ['tasks/archive.json']
    });
    write(data, archive);
    console.log('Archived ' + ids.length + ' historical task record(s) from ' + sourceSha + '.');
    return;
  }

  if (command === 'archive') {
    const ids = required(values, 'ids').split(';').map(item => item.trim()).filter(Boolean);
    const reason = required(values, 'reason');
    const existingArchive = fs.existsSync(ARCHIVE)
      ? JSON.parse(fs.readFileSync(ARCHIVE, 'utf8'))
      : { version: 1, entries: [] };
    const supersededIds = (values['superseded-ids'] || '').split(';').map(item => item.trim()).filter(Boolean);
    const archive = archiveTasks(data, ids, reason, existingArchive, { supersededIds });
    const ownerTask = data.tasks.find(item => item.id === data.activeTaskId && item.status === 'active');
    if (!ownerTask) throw new Error('Archive compaction requires an active task owner.');
    ownerTask.changedFiles = [...new Set([...(ownerTask.changedFiles || []), 'tasks/archive.json'])].sort();
    ownerTask.checkpoints.push({
      note: 'Archived ' + ids.length + ' completed or superseded task records.',
      stage: ownerTask.currentStage,
      createdAt: new Date().toISOString(),
      branch: snapshot.branch,
      gitStatus: snapshot.status,
      changedFiles: ['tasks/archive.json']
    });
    write(data, archive);
    console.log('Archived ' + ids.length + ' task(s); live register now contains ' + data.tasks.length + '.');
    return;
  }

  if (command === 'amend-scope') {
    const target = data.tasks.find(item => item.id === args[0]);
    if (!target) throw new Error('Task not found: ' + (args[0] || ''));
    const additions = required(values, 'add').split(';').map(item => item.trim()).filter(Boolean);
    const added = amendTaskScope(target, additions, required(values, 'reason'));
    write(data);
    console.log('Amended ' + target.id + ' scope; added ' + added.length + ' path(s).');
    return;
  }

  if (command === 'resume') {
    const task = resumeTask(data, args[0]);
    write(data);
    console.log('Resumed ' + task.id + ' at ' + task.currentStage.toUpperCase() + '.');
    return;
  }

  if (command === 'activate') {
    if (data.activeTaskId) throw new Error('Task ' + data.activeTaskId + ' is already active.');
    const task = data.tasks.find(item => item.id === args[0] && item.status === 'queued');
    if (!task) throw new Error('Queued task not found: ' + args[0]);
    const unmetDependencies = getUnmetDependencies(data, task);
    if (unmetDependencies.length) {
      throw new Error('Cannot activate ' + task.id + '; unmet dependencies: ' + unmetDependencies.join(', ') + '.');
    }
    task.status = 'active';
    task.currentStage = 'inspect';
    task.activatedAt = new Date().toISOString();
    data.activeTaskId = task.id;
    data.nextTaskId = null;
    write(data);
    console.log('Activated ' + task.id + ' at INSPECT.');
    return;
  }

  if (command === 'pause') {
    const task = active(data);
    pauseTask(task, required(values, 'reason'), snapshot);
    data.activeTaskId = null;
    data.nextTaskId = data.tasks.find(item => item.status === 'queued')?.id ?? null;
    write(data);
    console.log('Paused ' + task.id + ' at ' + task.currentStage.toUpperCase() + '; progress and checkpoint preserved.');
    return;
  }

  const task = active(data);

  if (command === 'advance') {
    advanceTask(task, required(values, 'evidence'), Boolean(values.approved), snapshot);
    write(data);
    console.log('Advanced ' + task.id + ' to ' + task.currentStage.toUpperCase() + '; automatic checkpoint saved.');
    return;
  }

  if (command === 'record-committed') {
    const paths = recordCommittedPaths(task, required(values, 'base'), execFileSync, data.tasks);
    write(data);
    console.log('Recorded ' + paths.length + ' committed implementation paths.');
    return;
  }

  if (command === 'checkpoint') {
    task.checkpoints.push({
      note: required(values, 'note'),
      stage: task.currentStage,
      createdAt: new Date().toISOString(),
      branch: snapshot.branch,
      gitStatus: snapshot.status,
      changedFiles: snapshot.files
    });
    task.changedFiles = [...new Set([...task.changedFiles, ...snapshot.files])].sort();
    write(data);
    console.log('Checkpoint saved; captured ' + snapshot.files.length + ' changed paths.');
    return;
  }

  if (command === 'record-check') {
    if (task.currentStage !== 'verify') throw new Error('Verification checks can only be recorded during VERIFY.');
    const name = required(values, 'name');
    const status = required(values, 'status');
    if (!['passed', 'failed', 'not-run'].includes(status)) {
      throw new Error('Status must be passed, failed, or not-run.');
    }
    task.verification.checks = task.verification.checks.filter(check => check.name !== name);
    task.verification.checks.push({
      name,
      status,
      details: values.details || '',
      recordedAt: new Date().toISOString()
    });
    write(data);
    console.log('Recorded ' + name + ': ' + status + '.');
    return;
  }

  if (command === 'review-diff') {
    if (task.currentStage !== 'verify') throw new Error('Final diff review can only be recorded during VERIFY.');
    if (values.confirmed !== true) throw new Error('Confirm diff review with --confirmed.');
    task.finalDiffReviewed = true;
    task.diffReviewedAt = new Date().toISOString();
    write(data);
    console.log('Final diff review recorded.');
    return;
  }

  if (command === 'complete') {
    if (task.currentStage !== 'verify') throw new Error('Only a task in VERIFY can be completed.');
    const evidence = required(values, 'evidence');
    if (!canComplete(task, evidence)) {
      throw new Error('Cannot complete: VERIFY evidence, at least one passing check, all checks passing and final diff review are required.');
    }
    task.stageRecords.verify = { evidence, completedAt: new Date().toISOString() };
    task.status = 'complete';
    task.completedAt = new Date().toISOString();
    task.outstanding = (values.outstanding || '').split(';').map(item => item.trim()).filter(Boolean);
    data.activeTaskId = null;
    data.nextTaskId = data.tasks.find(item => item.status === 'queued')?.id ?? null;
    write(data);
    console.log('Completed ' + task.id + '. Next queued task: ' + (data.nextTaskId || 'none') + '.');
    return;
  }

  if (command === 'block') {
    task.status = 'blocked';
    task.blockReason = required(values, 'reason');
    task.blockedAt = new Date().toISOString();
    data.activeTaskId = null;
    data.nextTaskId = task.id;
    write(data);
    console.log('Blocked ' + task.id + '; progress preserved.');
    return;
  }

  throw new Error('Unknown command. Supported: status, validate, guard, create, amend-scope, archive, archive-history, activate, pause, resume, advance, checkpoint, record-committed, record-check, review-diff, complete, block.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    execute(process.argv[2] || 'status', process.argv.slice(3));
  } catch (error) {
    console.error('Task controller: ' + error.message);
    process.exitCode = 1;
  }
}
