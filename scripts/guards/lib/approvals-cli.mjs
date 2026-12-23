// User commands for plan approvals (TASK-002), run in the user's own terminal:
//   guard.sh approve NNN           approve the exact current text of docs/decisions/plans/TASK-NNN.yml (type "yes")
//   guard.sh revoke NNN            withdraw the approval
//   guard.sh approvals             list approvals and whether each still matches its plan
// Interactive terminal only, refused when any Claude marker is set; the protect rule also denies
// agents running them (TASK-002 BUG-001, SEC-004).
import { writeSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { approvalsFileProblem, hashPlan, planPath, readApprovals, readPlanText, verifyPlan, writeApprovals } from './plan.mjs';
import { currentBranch } from './repo.mjs';
import { parseYaml } from './yaml.mjs';

const print = (text) => writeSync(1, `${text}\n`);
const problem = (text) => {
  writeSync(2, `✗ ${text}\n`);
  return 1;
};

function taskArg(args) {
  const value = String(args[0] ?? '');
  return /^\d{1,3}$/.test(value) ? value.padStart(3, '0') : null;
}

function describe(plan, sha256) {
  const section = (title, items) => `  ${title}: ${items.length ? items.join(', ') : '(none)'}`;
  return [
    `Plan TASK-${plan.task} on ${plan.branch}${plan.summary ? ` — ${plan.summary}` : ''}`,
    section('may write', plan.write),
    section('may run', plan.commands),
    section('may start agents', plan.agents),
    section('may install', plan.dependencies),
    '  how: only Claude file tools inside "may write", listed agents, and commands written exactly as listed run without a prompt;',
    '       shell writes, other commands, protected files, unverifiable commands and the push still prompt; denies stay denies',
    plan.commands.length ? '  WARNING: listed build/test commands (mvnw, npm run…) run project code as you, with no prompt; that code can do anything\n           your account can, including changing approvals. Approve only plans whose build files you trust.' : null,
    `  plan hash: ${sha256.slice(0, 12)}`,
  ].filter(Boolean).join('\n');
}

const CLAUDE_MARKERS = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT', 'CLAUDE_PROJECT_DIR'];
const userTerminal = () => !CLAUDE_MARKERS.some((name) => name in process.env) && process.stdin.isTTY && process.stdout.isTTY;
const NOT_TERMINAL = 'run this yourself in an interactive terminal (PowerShell, cmd, or "winpty bash …" in Git Bash), not from a Claude session or a pipe';

async function confirmed() {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question('Approve this plan? Type "yes": ');
  prompt.close();
  return answer.trim().toLowerCase() === 'yes';
}

export async function approve(args) {
  if (!userTerminal()) return problem(NOT_TERMINAL);
  const number = taskArg(args);
  if (!number) return problem('usage: guard.sh approve NNN');
  const fileProblem = approvalsFileProblem();
  if (fileProblem) return problem(`${fileProblem}; fix or delete it first (other approvals would be lost)`);
  const text = readPlanText(number);
  if (!text) return problem(`no plan file ${planPath(number)}`);
  let branch;
  try {
    branch = parseYaml(text).branch;
  } catch (error) {
    return problem(`plan is not valid YAML (${error.message})`);
  }
  const sha256 = hashPlan(text);
  const { plan, problem: why } = verifyPlan({ text, number, branch, record: { sha256 } });
  if (!plan) return problem(why);
  print(describe(plan, sha256));
  if (currentBranch() !== plan.branch) print(`  note: you are on ${currentBranch()}; the approval applies on ${plan.branch}`);
  if (!(await confirmed())) return problem('not approved (answer "yes")');
  writeApprovals({ ...readApprovals(), [number]: { sha256, branch: plan.branch, approvedAt: new Date().toISOString() } });
  print(`✓ TASK-${number} approved. Editing the plan file voids the approval.`);
  return 0;
}

export function revoke(args) {
  if (!userTerminal()) return problem(NOT_TERMINAL);
  const number = taskArg(args);
  if (!number) return problem('usage: guard.sh revoke NNN');
  const approvals = readApprovals();
  if (!approvals[number]) return problem(`TASK-${number} has no approval`);
  delete approvals[number];
  writeApprovals(approvals);
  print(`✓ TASK-${number} approval revoked.`);
  return 0;
}

export function listApprovals() {
  const approvals = readApprovals();
  const numbers = Object.keys(approvals).sort();
  if (!numbers.length) print('No approved plans.');
  for (const number of numbers) {
    const record = approvals[number];
    if (record.branch !== currentBranch()) {
      print(`TASK-${number} on ${record.branch}, approved ${record.approvedAt}: check it from that branch's worktree`);
      continue;
    }
    const { problem: why } = verifyPlan({ text: readPlanText(number), number, branch: record.branch, record });
    print(`TASK-${number} on ${record.branch}, approved ${record.approvedAt}: ${why ?? 'valid'}`);
  }
  return 0;
}
