// Turns a tool's hook input into one action shape that every rule understands.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { positional, parseCommand } from './shell.mjs';
import { ROOT, toRepoPath } from './repo.mjs';

const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob', 'NotebookRead']);
const FETCH_TOOLS = new Set(['WebFetch', 'WebSearch']);

function readCurrent(absolutePath) {
  try {
    return existsSync(absolutePath) ? readFileSync(absolutePath, 'utf8') : '';
  } catch {
    return '';
  }
}

// Resulting file text after an Edit / MultiEdit / Write, so rules can inspect it.
function resultingContent(tool, input, current) {
  if (tool === 'Write') return input.content ?? '';
  if (tool === 'NotebookEdit') return input.new_source ?? '';
  const edits = tool === 'MultiEdit' ? input.edits ?? [] : [input];
  let text = current;
  for (const edit of edits) {
    const oldText = edit.old_string ?? '';
    const newText = edit.new_string ?? '';
    text = edit.replace_all ? text.split(oldText).join(newText) : text.replace(oldText, () => newText);
  }
  return text;
}

export function roleOf(input) {
  if (input.agent_id) return { role: input.agent_type || 'unknown', isSubagent: true };
  return { role: input.agent_type || 'lead', isSubagent: false };
}

export function normalise(input) {
  const tool = input.tool_name ?? '';
  const toolInput = input.tool_input ?? {};
  const cwd = input.cwd || ROOT;
  const action = { tool, cwd, ...roleOf(input), kind: 'other' };

  if (tool === 'Bash' || tool === 'PowerShell') {
    action.kind = 'bash';
    action.command = toolInput.command ?? '';
    action.segments = parseCommand(action.command);
  } else if (WRITE_TOOLS.has(tool)) {
    const rawPath = toolInput.file_path ?? toolInput.notebook_path ?? toolInput.path;
    const absolute = resolve(cwd, String(rawPath ?? '').replace(/\\/g, '/'));
    const current = readCurrent(absolute);
    action.kind = 'write';
    action.rawPath = rawPath;
    action.path = toRepoPath(rawPath, cwd);
    action.exists = existsSync(absolute);
    action.oldContent = current;
    action.content = resultingContent(tool, toolInput, current);
    action.added = tool === 'Write' ? action.content : (toolInput.edits ?? [toolInput]).map((edit) => edit.new_string ?? edit.new_source ?? '').join('\n');
  } else if (READ_TOOLS.has(tool)) {
    action.kind = 'read';
    action.rawPath = toolInput.file_path ?? toolInput.notebook_path ?? toolInput.path ?? '';
    action.path = toRepoPath(action.rawPath, cwd);
    action.pattern = toolInput.pattern ?? toolInput.glob ?? '';
  } else if (FETCH_TOOLS.has(tool)) {
    action.kind = 'fetch';
  }
  return action;
}

const PATH_WRITERS = new Set(['rm', 'rmdir', 'unlink', 'shred', 'truncate', 'touch', 'mkdir', 'chmod', 'chown', 'tee']);

// Paths (repo-relative, or null when outside the repo) that a shell command writes.
export function bashWriteTargets(action) {
  const targets = [];
  for (const segment of action.segments ?? []) {
    const add = (paths) => targets.push(...paths.map((raw) => ({ raw, path: toRepoPath(raw, action.cwd) })));
    add(segment.redirects.filter((target) => !/^\/dev\/(null|stdout|stderr)$/.test(target)));
    const { name, args } = segment;
    const files = positional(args);
    if (PATH_WRITERS.has(name)) add(name === 'chmod' || name === 'chown' ? files.slice(1) : files);
    else if (name === 'cp' || name === 'install' || name === 'ln') add(files.slice(-1));
    else if (name === 'mv') add(files);
    else if ((name === 'sed' || name === 'perl') && args.some((arg) => /^-[a-z]*i/.test(arg))) add(files.slice(1));
    else if (name === 'dd') add(args.filter((arg) => arg.startsWith('of=')).map((arg) => arg.slice(3)));
    else if (name === 'git' && /^(checkout|restore)$/.test(args[1] ?? '') && args.includes('--')) add(args.slice(args.indexOf('--') + 1));
  }
  return targets;
}

// Every token in a shell command that looks like a path (for secret-file checks).
export function bashPathTokens(action) {
  const tokens = [];
  for (const segment of action.segments ?? []) tokens.push(...segment.args.slice(1), ...segment.redirects);
  return tokens.filter((token) => !token.startsWith('-') || token.includes('/')).map((token) => token.replace(/^[^=]*=(?=.*[./])/, ''));
}
