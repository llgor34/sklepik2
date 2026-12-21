// Generates Claude Code skills from the single tool-neutral source: Appendix A of
// BreakPoint-Proposal.md (spec §15). Generated files MUST NOT be edited by hand.
// Usage: node scripts/skills/generate.mjs [--check]   (--check: fail if out of date)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// GUARD_REPO_ROOT: check another checkout (CI runs trusted code against the PR).
const ROOT = resolve(process.env.GUARD_REPO_ROOT || resolve(dirname(fileURLToPath(import.meta.url)), '../..'));
const SPEC = resolve(ROOT, 'BreakPoint-Proposal.md');
const OUT = resolve(ROOT, '.claude/skills');

function purposes(spec) {
  const table = spec.slice(spec.indexOf('## §15'), spec.indexOf('## §16'));
  const map = {};
  for (const match of table.matchAll(/^\| `([a-z-]+)` \| ([^|]+) \| ([^|]+) \|$/gm)) map[match[1]] = { usedBy: match[2].trim(), purpose: match[3].trim() };
  return map;
}

function skills(spec) {
  const appendix = spec.slice(spec.indexOf('## Appendix A'));
  return appendix.split(/^### /m).slice(1).map((section) => {
    const name = section.match(/^`([a-z-]+)`/)[1];
    const body = section.slice(section.indexOf('\n') + 1).trim();
    const when = body.match(/When: ([^\n]+?)\.?$/m)?.[1] ?? '';
    return { name, body, when };
  });
}

function render(skill, info) {
  const description = `${info.purpose}. Use when: ${skill.when}. Used by: ${info.usedBy}.`.replace(/"/g, "'");
  return [
    '---',
    `name: ${skill.name}`,
    `description: "${description}"`,
    '---',
    '',
    `<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->`,
    '',
    `# ${skill.name}`,
    '',
    skill.body,
    '',
    'Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.',
    '',
  ].join('\n');
}

const spec = readFileSync(SPEC, 'utf8').replace(/\r\n/g, '\n');
const info = purposes(spec);
const check = process.argv.includes('--check');
const stale = [];
const generated = new Set();
for (const skill of skills(spec)) {
  if (!info[skill.name]) throw new Error(`skill ${skill.name} missing from the §15 table`);
  const file = resolve(OUT, skill.name, 'SKILL.md');
  const text = render(skill, info[skill.name]);
  generated.add(skill.name);
  const current = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
  if (current === text) continue;
  stale.push(skill.name);
  if (!check) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}
const extra = existsSync(OUT) ? readdirSync(OUT).filter((name) => !generated.has(name)) : [];
if (check && (stale.length || extra.length)) {
  console.error(`Skills out of date: ${[...stale, ...extra.map((name) => `${name} (not in Appendix A)`)].join(', ')}. Run: node scripts/skills/generate.mjs`);
  process.exit(1);
}
console.log(check ? 'Skills up to date.' : `Generated ${generated.size} skills${stale.length ? ` (updated: ${stale.join(', ')})` : ''}.`);
