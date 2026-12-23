// Approved plans (TASK-002): the Orchestrator writes docs/decisions/plans/TASK-NNN.yml with the
// task's scope; the user approves its exact text in their own terminal (guard.sh approve NNN).
// While the approval matches, actions inside the scope are allowed without a prompt.
// Approvals live in the git common dir, which agents cannot write (rule guards-protected).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { bashWriteTargets } from './actions.mjs';
import { matchesAny } from './glob.mjs';
import { ROOT, git, isProtected, taskNumber } from './repo.mjs';
import { positional } from './shell.mjs';
import { parseYaml } from './yaml.mjs';

export const PLAN_DIR = 'docs/decisions/plans';
export const APPROVALS_FILE = 'breakpoint-approvals.json';

const READ_ONLY = new Set(['ls', 'cat', 'head', 'tail', 'wc', 'grep', 'rg', 'pwd', 'echo', 'printf', 'sort', 'uniq', 'diff', 'which', 'test', 'true', 'cd', 'stat', 'file', 'tree', 'du', 'date', 'sed', 'cut', 'tr', 'basename', 'dirname', 'realpath', 'find']);
const READ_ONLY_GIT = new Set(['status', 'diff', 'log', 'show', 'rev-parse', 'ls-files', 'blame', 'grep', 'describe', 'shortlog', 'cat-file', 'merge-base', 'rev-list', 'fetch']);
const FIND_ACTIONS = /^-(delete|exec|execdir|ok|okdir|fprint|fprintf|fls)$/;
const VALUE_OPTIONS = new Set(['--prefix', '-C', '--dir', '--cwd', '-w', '--workspace', '-f', '--file']);

export const planPath = (number) => `${PLAN_DIR}/TASK-${number}.yml`;
export const hashPlan = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const list = (value) => (Array.isArray(value) ? value.map(String) : []);

// Checks a plan text against its approval record. Returns { plan } or { problem }.
export function verifyPlan({ text, number, branch, record }) {
  if (!text) return { problem: `no plan file ${planPath(number)}` };
  let raw;
  try {
    raw = parseYaml(text);
  } catch (error) {
    return { problem: `plan is not valid YAML (${error.message})` };
  }
  if (String(raw.task ?? '') !== number) return { problem: `plan is for TASK-${raw.task}, not TASK-${number}` };
  if (raw.branch !== branch) return { problem: `plan names branch ${raw.branch}, not ${branch}` };
  if (!record) return { problem: `plan TASK-${number} is not approved` };
  if (record.sha256 !== hashPlan(text)) return { problem: `plan TASK-${number} changed since it was approved` };
  const plan = { task: number, branch, summary: String(raw.summary ?? ''), write: list(raw.write), commands: list(raw.commands), agents: list(raw.agents), dependencies: list(raw.dependencies) };
  return { plan };
}

export function approvalsPath() {
  const dir = git(['rev-parse', '--git-common-dir'], { allowFail: true });
  return dir ? resolve(ROOT, dir, APPROVALS_FILE) : null;
}

export function readApprovals() {
  const path = approvalsPath();
  if (!path || !existsSync(path)) return {};
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return {};
  }
}

export function writeApprovals(approvals) {
  writeFileSync(approvalsPath(), `${JSON.stringify(approvals, null, 2)}\n`);
}

export function readPlanText(number) {
  const path = resolve(ROOT, planPath(number));
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

// The approved plan for the branch's task, or { problem } explaining why there is none.
export function planStatus(branch) {
  const number = taskNumber(branch);
  if (!number) return { problem: 'not a task branch' };
  return verifyPlan({ text: readPlanText(number), number, branch, record: readApprovals()[number] ?? null });
}

const words = (args) => {
  const out = [];
  for (let index = 1; index < args.length; index++) {
    if (VALUE_OPTIONS.has(args[index])) index++;
    else if (!args[index].startsWith('-')) out.push(args[index]);
  }
  return out;
};

function commandListed(segment, plan) {
  const used = [segment.name.replace(/\.cmd$/, ''), ...words(segment.args)];
  return plan.commands.some((entry) => {
    const wanted = entry.trim().split(/\s+/);
    return wanted.every((word, index) => used[index] === word);
  });
}

function readOnly(segment) {
  const { name, args } = segment;
  if (name === 'git') return READ_ONLY_GIT.has(words(args)[0]);
  if (name === 'find') return !args.some((arg) => FIND_ACTIONS.test(arg));
  if (name === 'sed') return !args.some((arg) => /^-[a-z]*i/.test(arg) || arg.startsWith('--in-place'));
  return READ_ONLY.has(name);
}

const writable = (path, plan) => Boolean(path) && !isProtected(path) && matchesAny(path, plan.write);

// True when the action stays inside the approved scope.
export function inScope(action, plan) {
  if (action.kind === 'write') return writable(action.path, plan);
  if (action.kind === 'read') return Boolean(action.path);
  if (action.kind === 'agent') return plan.agents.includes(action.agentType);
  if (action.kind !== 'bash' || action.opaque.length) return false;
  if (!action.segments.every((segment) => readOnly(segment) || commandListed(segment, plan))) return false;
  return bashWriteTargets(action).every((target) => !target.unknown && writable(target.path, plan));
}

// Dependency pauses are covered when every package named is listed with the same version.
export function asksCovered(asks, plan) {
  return asks.every((finding) => finding.rule === 'dependencies' && finding.packages?.length && finding.packages.every((pkg) => plan.dependencies.includes(pkg)));
}

// Commands that change approvals: only the user, outside any agent session.
export function changesApprovals(segment) {
  const file = positional(segment.args).find((arg) => /(^|\/)guard\.(sh|mjs)$/.test(arg));
  if (file && segment.args.some((arg) => arg === 'approve' || arg === 'revoke')) return true;
  return false;
}

export const isApprovalsFile = (rawPath) => basename(String(rawPath ?? '').replace(/\\/g, '/')) === APPROVALS_FILE;
