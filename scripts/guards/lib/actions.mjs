// Turns a tool's hook input into one action shape that every rule understands.
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { positional, parseCommand } from './shell.mjs';
import { ROOT, isUnknownPath, realAbsolute, toNativePath, toRepoPath } from './repo.mjs';

const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob', 'NotebookRead', 'LS']);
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

function absoluteOf(rawPath, cwd) {
  const path = toNativePath(rawPath);
  return realAbsolute(isAbsolute(path) ? path : resolve(toNativePath(cwd), path));
}

// Gives every shell segment the working directory it runs in (follows cd / pushd).
function trackDirectories(segments, startCwd) {
  let cwd = startCwd;
  for (const segment of segments) {
    segment.cwd = cwd;
    if (segment.name !== 'cd' && segment.name !== 'pushd') continue;
    const target = positional(segment.args)[0];
    if (!target || isUnknownPath(target) || target === '-') cwd = null;
    else if (cwd !== null) cwd = resolve(toNativePath(cwd), toNativePath(target));
  }
  return segments;
}

export function normalise(input) {
  const tool = input.tool_name ?? '';
  const toolInput = input.tool_input ?? {};
  const cwd = input.cwd || ROOT;
  const action = { tool, cwd, ...roleOf(input), kind: 'other' };

  if (tool === 'Bash' || tool === 'PowerShell') {
    action.kind = 'bash';
    action.command = toolInput.command ?? '';
    action.segments = trackDirectories(parseCommand(action.command), cwd);
    action.opaque = [...new Set(action.segments.flatMap((segment) => segment.opaque))];
  } else if (WRITE_TOOLS.has(tool)) {
    const rawPath = toolInput.file_path ?? toolInput.notebook_path ?? toolInput.path;
    const absolute = absoluteOf(rawPath, cwd);
    const current = readCurrent(absolute);
    action.kind = 'write';
    action.rawPath = rawPath;
    action.realPath = absolute;
    action.path = toRepoPath(rawPath, cwd);
    action.exists = existsSync(absolute);
    action.oldContent = current;
    action.content = resultingContent(tool, toolInput, current);
    action.added = tool === 'Write' ? action.content : (toolInput.edits ?? [toolInput]).map((edit) => edit.new_string ?? edit.new_source ?? '').join('\n');
  } else if (READ_TOOLS.has(tool)) {
    action.kind = 'read';
    action.rawPath = toolInput.file_path ?? toolInput.notebook_path ?? toolInput.path ?? '';
    action.realPath = action.rawPath ? absoluteOf(action.rawPath, cwd) : '';
    action.path = toRepoPath(action.rawPath || '.', cwd);
    action.pattern = tool === 'Glob' ? toolInput.pattern ?? '' : '';
    action.glob = toolInput.glob ?? '';
  } else if (FETCH_TOOLS.has(tool)) {
    action.kind = 'fetch';
  } else if (tool === 'Agent' || tool === 'Task') {
    action.kind = 'agent';
    action.agentType = toolInput.subagent_type || 'general-purpose';
  }
  return action;
}

const PATH_WRITERS = new Set(['rm', 'rmdir', 'unlink', 'shred', 'truncate', 'touch', 'mkdir', 'chmod', 'chown', 'tee', 'del', 'remove-item', 'set-content', 'out-file', 'new-item']);

function targetDirectory(args) {
  const index = args.findIndex((arg) => arg === '-t' || arg === '--target-directory');
  if (index >= 0) return args[index + 1];
  return args.find((arg) => arg.startsWith('--target-directory='))?.split('=')[1];
}

// Paths a shell command writes: { raw, path (repo-relative or null = outside), unknown }.
export function bashWriteTargets(action) {
  const targets = [];
  for (const segment of action.segments ?? []) {
    // A glob in a file it creates or overwrites hides the real target (SEC-006); deletes keep
    // their globs for rule destructive (rm -rf dist/*).
    const deletes = /^(rm|rmdir|unlink|del|remove-item)$/.test(segment.name);
    const add = (paths) => {
      for (const raw of paths) {
        const unknown = isUnknownPath(raw) || segment.cwd === null || (!deletes && /[*?[]/.test(raw));
        targets.push({ raw, unknown, path: unknown ? null : toRepoPath(raw, segment.cwd) });
      }
    };
    add(segment.redirects.filter((target) => !/^\/dev\/(null|stdout|stderr)$/.test(target) && !/^&/.test(target)));
    const { name, args } = segment;
    const files = positional(args);
    if (PATH_WRITERS.has(name)) add(name === 'chmod' || name === 'chown' ? files.slice(1) : files);
    else if (name === 'cp' || name === 'install' || name === 'ln' || name === 'copy-item' || name === 'move-item') {
      const dir = targetDirectory(args);
      add(dir ? [dir] : files.slice(-1));
    } else if (name === 'mv') {
      const dir = targetDirectory(args);
      add(dir ? [dir, ...files.filter((file) => file !== dir)] : files);
    } else if ((name === 'sed' || name === 'perl') && args.some((arg) => /^-[a-zA-Z]*i/.test(arg) || /^--?i(n-place)?(=|$)/.test(arg))) add(files.slice(1));
    else if (name === 'dd') add(args.filter((arg) => arg.startsWith('of=')).map((arg) => arg.slice(3)));
    else if (name === 'git' && /^(checkout|restore)$/.test(args[1] ?? '') && args.includes('--')) add(args.slice(args.indexOf('--') + 1));
  }
  return targets;
}

// Every token in a shell command that could name a file (for secret-file checks).
export function bashPathTokens(action) {
  const tokens = [];
  for (const segment of action.segments ?? []) tokens.push(...segment.args.slice(1), ...segment.redirects, ...segment.inputs);
  return tokens.map((token) => token.replace(/^[^=]*=(?=.*[./])/, '')).filter((token) => !token.startsWith('-') || token.includes('/'));
}
