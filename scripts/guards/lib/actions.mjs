// Turns a tool's hook input into one action shape that every rule understands.
import { isAbsolute, resolve } from 'node:path';
import { positional, parseCommand } from './shell.mjs';
import { ROOT, isUnknownPath, realAbsolute, toNativePath, toRepoPath } from './repo.mjs';

const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob', 'NotebookRead', 'LS']);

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
  const action = { tool, cwd, isSubagent: Boolean(input.agent_id), kind: 'other' };

  if (tool === 'Bash' || tool === 'PowerShell') {
    action.kind = 'bash';
    action.command = toolInput.command ?? '';
    action.segments = trackDirectories(parseCommand(action.command), cwd);
  } else if (WRITE_TOOLS.has(tool)) {
    const rawPath = toolInput.file_path ?? toolInput.notebook_path ?? toolInput.path;
    action.kind = 'write';
    action.rawPath = rawPath;
    action.realPath = absoluteOf(rawPath, cwd);
    action.path = toRepoPath(rawPath, cwd);
    action.added = tool === 'Write' ? toolInput.content ?? '' : (toolInput.edits ?? [toolInput]).map((edit) => edit.new_string ?? edit.new_source ?? '').join('\n');
  } else if (READ_TOOLS.has(tool)) {
    action.kind = 'read';
    action.rawPath = toolInput.file_path ?? toolInput.notebook_path ?? toolInput.path ?? '';
    action.realPath = action.rawPath ? absoluteOf(action.rawPath, cwd) : '';
    action.path = toRepoPath(action.rawPath || '.', cwd);
    action.pattern = tool === 'Glob' ? toolInput.pattern ?? '' : '';
    action.glob = toolInput.glob ?? '';
  }
  return action;
}

// Every token in a shell command that could name a file (for secret-file checks).
export function bashPathTokens(action) {
  const tokens = [];
  for (const segment of action.segments ?? []) tokens.push(...segment.args.slice(1), ...segment.redirects, ...segment.inputs);
  return tokens.map((token) => token.replace(/^[^=]*=(?=.*[./])/, '')).filter((token) => !token.startsWith('-') || token.includes('/'));
}
