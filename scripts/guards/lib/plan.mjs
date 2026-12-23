// Approved plans (TASK-002): the Orchestrator writes docs/decisions/plans/TASK-NNN.yml with the
// task's scope; the user approves its exact text in their own terminal (guard.sh approve NNN).
// While the approval matches, actions inside the scope are allowed without a prompt.
// Approvals live in the git common dir, which agents cannot write (rule guards-protected).
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { bashWriteTargets } from './actions.mjs';
import { matchesAny } from './glob.mjs';
import { ROOT, TASK_BRANCH, git, isProtected, taskNumber, toNativePath, toRepoPath } from './repo.mjs';
import { parseYaml } from './yaml.mjs';

export const PLAN_DIR = 'docs/decisions/plans';
export const APPROVALS_FILE = 'breakpoint-approvals.json';

// A command is auto-allowed only when written in this plain form: words of these characters,
// quotes only around such words, parts joined by "&&", and every part either "cd <folder in repo>"
// or a command listed in the plan, followed only by plain words or the options below.
const PLAIN_COMMAND = /^[\p{L}\p{N} ._\-\/:=@+,%'"&]+$/u;
const PLAIN_WORD = /^[\p{L}\p{N}._\-\/:=@+,%]+$/u;
const EXTRA_OPTIONS = /^(-q|--quiet|-B|--batch-mode|-ntp|--no-transfer-progress|-e|--errors|-D[\w.-]+(=[\w.,-]*)?|--watch=false|--no-watch)$/;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]|\r(?!\n)/;
// Windows 8.3 short names (MVN~1) can name a protected file under another spelling (SEC-020).
export const SHORT_NAME = /(^|[\\/])[^\\/]*~\d/;
const UNSAFE_FOLDER = /(^|\/)(node_modules|downloads|\.git)(\/|$)/;
const MAVEN = /^(\.\/)?(mvnw|mvn)(\.cmd)?$/;

export const planPath = (number) => `${PLAN_DIR}/TASK-${number}.yml`;
export const hashPlan = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const list = (value) => (Array.isArray(value) ? value.map(String) : []);

// Checks a plan text against its approval record. Returns { plan } or { problem }.
export function verifyPlan({ text, number, branch, record }) {
  if (!text) return { problem: `no plan file ${planPath(number)}` };
  if (CONTROL_CHARACTERS.test(text)) return { problem: 'plan contains control or invisible characters' };
  let raw;
  try {
    raw = parseYaml(text);
  } catch (error) {
    return { problem: `plan is not valid YAML (${error.message})` };
  }
  if (String(raw.task ?? '') !== number) return { problem: `plan is for TASK-${raw.task}, not TASK-${number}` };
  if (raw.branch !== branch) return { problem: `plan names branch ${raw.branch}, not ${branch}` };
  if (!TASK_BRANCH.test(branch) || taskNumber(branch) !== number) return { problem: `plan branch ${branch} is not task/${number}-short-name` };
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
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

// Null when the approvals file is missing or valid JSON; otherwise why it cannot be used.
export function approvalsFileProblem() {
  const path = approvalsPath();
  if (!path || !existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? null : `${path} is not a JSON object`;
  } catch (error) {
    return `${path} is not valid JSON (${error.message})`;
  }
}

export function writeApprovals(approvals) {
  writeFileSync(approvalsPath(), `${JSON.stringify(approvals, null, 2)}\n`);
}

// Sessions that read content the scanner flagged lose auto-allow until they end (SEC-012).
const flaggedPath = () => approvalsPath()?.replace(/\.json$/, '.flagged');
export function flagSession(sessionId) {
  const path = flaggedPath();
  if (path && sessionId) appendFileSync(path, `${sessionId}\n`);
}
export function sessionFlagged(sessionId) {
  const path = flaggedPath();
  if (!path || !sessionId || !existsSync(path)) return false;
  return readFileSync(path, 'utf8').split('\n').includes(String(sessionId));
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

// Splits a plain command into parts of words; null when it is not in the plain form.
export function plainParts(command) {
  const text = command.trim();
  if (!text || !PLAIN_COMMAND.test(text)) return null;
  const parts = text.split(/\s+&&\s+/);
  const result = [];
  for (const part of parts) {
    const words = [];
    for (const match of part.matchAll(/'([^'"]*)'|"([^'"]*)"|([^\s'"]+)|(\S)/g)) {
      const word = match[1] ?? match[2] ?? match[3];
      if (word === undefined || word.includes('&') || (match[3] !== undefined && !PLAIN_WORD.test(word))) return null;
      words.push(word);
    }
    if (!words.length) return null;
    result.push(words);
  }
  return result;
}

function listedCommand(words, plan) {
  return plan.commands.some((entry) => {
    const wanted = entry.trim().split(/\s+/);
    if (wanted.length > words.length || !wanted.every((word, index) => words[index] === word)) return false;
    // Maven: extra goals like g:a:v:goal or prefix:goal would run plugins outside the POM (SEC-017).
    return words.slice(wanted.length).every((word) => (!word.startsWith('-') || EXTRA_OPTIONS.test(word)) && !(MAVEN.test(words[0]) && word.includes(':')));
  });
}

function commandInScope(action, plan) {
  if (action.tool !== 'Bash' || action.opaque.length || bashWriteTargets(action).length) return false;
  const parts = plainParts(action.command);
  if (!parts) return false;
  let cwd = action.cwd;
  for (const words of parts) {
    if (words[0] === 'cd') {
      // Only into an existing folder the plan may write, never node_modules/downloads (SEC-016).
      const target = words[1] ?? '';
      const folder = words.length === 2 && !target.startsWith('-') ? toRepoPath(target, cwd) : null;
      if (folder === null || UNSAFE_FOLDER.test(folder) || !isDirectory(folder) || (folder !== '.' && !matchesAny(folder, plan.write))) return false;
      cwd = resolve(ROOT, folder);
    } else if (!listedCommand(words, plan)) return false;
  }
  return true;
}

const writable = (path, plan) => Boolean(path) && !isProtected(path) && !SHORT_NAME.test(path) && matchesAny(path, plan.write);
const isDirectory = (path) => {
  try {
    return statSync(resolve(ROOT, path)).isDirectory();
  } catch {
    return false;
  }
};

// True when the action stays inside the approved scope (TASK-002 round 1: only what the guard
// sees exactly — file tools, listed agents, plain listed commands; never shell writes).
export function inScope(action, plan) {
  if (action.kind === 'write') return writable(action.path, plan) && !isApprovalsFile(action.realPath);
  if (action.kind === 'read') return Boolean(action.path);
  if (action.kind === 'agent') return plan.agents.includes(action.agentType);
  if (action.kind === 'bash') return !SHORT_NAME.test(action.command) && commandInScope(action, plan);
  return false;
}

// Dependency pauses are covered when every package named is listed with the same version and
// the command names no other registry or config.
export function asksCovered(asks, plan) {
  return asks.every((finding) => finding.rule === 'dependencies' && finding.packages?.length && finding.packages.every((pkg) => plan.dependencies.includes(pkg)));
}

// Changing approvals is the user's job (TASK-002 BUG-001, SEC-004): any command word "approve" or
// "revoke", any terminal emulator that could fake the interactive "yes", and any mention of the
// approvals files. Disguised forms ($X, globs) are unverifiable and stop at a prompt (rule opaque).
const PTY_WRAPPERS = new Set(['script', 'expect', 'unbuffer', 'socat', 'winpty', 'tmux', 'screen', 'empty', 'pty', 'ssh', 'sshpass', 'plink', 'putty', 'mosh', 'telnet']);
export function changesApprovals(segment) {
  if (PTY_WRAPPERS.has(segment.name)) return true;
  return segment.args.slice(1).some((arg) => /^(approve|revoke)$/i.test(arg));
}
export const mentionsApprovalsFile = (command) => /breakpoint-approvals/i.test(String(command ?? ''));

// Approvals file and the session marker next to it, whatever case or trailing dots (Windows).
export const isApprovalsFile = (rawPath) => /^breakpoint-approvals/i.test(basename(String(rawPath ?? '').replace(/\\/g, '/')).replace(/[. ]+$/, ''));
