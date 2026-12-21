// One writer per folder (spec §11): each role writes only the paths in ownership.yml.
import { bashWriteTargets } from '../lib/actions.mjs';
import { isTestFile } from '../lib/patterns.mjs';
import { fileExists, isProtected, loadOwnership, roleAccess } from '../lib/repo.mjs';

export const name = 'ownership';

function owners(path, module) {
  return Object.keys(loadOwnership().roles ?? {}).filter((role) => role !== 'lead' && roleAccess(role, path, module));
}

function hint(role, path, module) {
  if (role === 'implementer' && isTestFile(path)) return 'Implementers never edit tests: file a test dispute (docs/decisions/TD-NNN) via the Orchestrator.';
  if ((role === 'implementer' || role === 'tester') && !module) return 'No module for this task: the Orchestrator must claim it in docs/TASKS.md with "Module: X" on a task/NNN-… branch.';
  const list = owners(path, module);
  return list.length ? `Owner: ${list.join(', ')}. Write a finding or a change request instead.` : 'No agent owns this path; ask the Orchestrator for a change request.';
}

function decide(action, path, exists, ctx) {
  if (action.role === 'lead') return null;
  if (!path) return action.isSubagent ? { decision: 'deny', reason: 'Agents write only inside the repository.' } : null;
  if (isProtected(path)) return null;
  if (!loadOwnership().roles?.[action.role]) return { decision: 'deny', reason: `Agent "${action.role}" has no write permissions (unknown role, read-only).` };
  const module = ctx.module();
  const access = roleAccess(action.role, path, module);
  if (access === 'write' || (access === 'create' && !exists)) return null;
  const why = access === 'create' ? 'may only create new stub files there, not edit existing ones' : 'may not write here';
  return { decision: 'deny', reason: `${action.role} ${why}: ${path}. ${hint(action.role, path, module)}` };
}

export function check(action, ctx) {
  if (action.kind === 'write') return [decide(action, action.path, action.exists, ctx)].filter(Boolean);
  if (action.kind !== 'bash' || action.role === 'lead') return [];
  return bashWriteTargets(action)
    .map((target) => decide(action, target.path, target.path ? fileExists(target.path) : true, ctx))
    .filter(Boolean);
}
