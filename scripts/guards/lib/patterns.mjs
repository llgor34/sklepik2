// Shared detection patterns: secret files, secret values, skipped tests, assertions.

// Files that hold secrets. `.env.example` / `.env.sample` are allowed templates.
// Names are normalised the way Windows does (trailing dots/spaces, ::$DATA streams).
export function isSecretFile(path) {
  const normalised = String(path).replace(/\\/g, '/').replace(/::\$DATA$/i, '').replace(/[. ]+$/, '').toLowerCase();
  const name = normalised.replace(/^.*\//, '');
  if (/^\.env(\..+)?$/.test(name) && !/^\.env\.(example|sample|template)$/.test(name)) return true;
  if (/\.(pem|key|p12|pfx|jks|keystore|asc)$/.test(name)) return true;
  if (/^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/.test(name)) return true;
  if (/^(credentials|secrets?)\.(json|ya?ml|properties)$/.test(name)) return true;
  return /(^|\/)secrets\//.test(normalised);
}

// Names used to test whether a glob (db/.env*, *.pem) could reach a secret file.
export const SECRET_NAMES = ['.env', '.env.local', '.env.production', 'server.key', 'cert.pem', 'id_rsa', 'id_ed25519', 'keystore.jks'];

export const SECRET_VALUES = [
  { id: 'private-key', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { id: 'aws-key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: 'github-token', regex: /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/ },
  { id: 'anthropic-key', regex: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { id: 'openai-key', regex: /\bsk-(proj-)?[A-Za-z0-9]{32,}/ },
  { id: 'slack-token', regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  { id: 'google-key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: 'jwt', regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  {
    id: 'hardcoded-secret',
    regex: /\b(password|passwd|secret|api[_-]?key|token|jwt[_-]?secret)\b["']?\s*[:=]\s*["'][^"'\s$<{]{12,}["']/i,
  },
];

// Returns [{ id, label }] for every secret-looking value in the text.
export function findSecretValues(text) {
  const found = [];
  for (const { id, regex } of SECRET_VALUES) {
    const match = String(text ?? '').match(regex);
    if (match) found.push({ id, label: `${id} (${match[0].slice(0, 12)}…)` });
  }
  return found;
}

export function findSecrets(text) {
  return findSecretValues(text).map((found) => found.label);
}

// Masks secret values and command-line passwords/tokens (for logs).
export function redact(text) {
  let out = String(text ?? '');
  for (const { regex } of SECRET_VALUES) out = out.replace(new RegExp(regex.source, `${regex.flags.replace('g', '')}g`), '[REDACTED]');
  return out.replace(/(\s-p)\S+/g, '$1[REDACTED]').replace(/(--password[= ]|\s-t\s+|--token[= ])\S+/gi, '$1[REDACTED]');
}

export function isTestFile(path) {
  return /(^|\/)src\/test\//.test(path) || /\.(spec|test)\.[cm]?[jt]sx?$/.test(path) || /(^|\/)e2e\//.test(path);
}

export const SKIP_MARKERS = /@Disabled\b|@Ignore\b|\b(it|test|describe|suite)\.(skip|only|todo)\s*\(|\b(xit|xtest|xdescribe|fit|fdescribe|ftest)\s*\(|Assumptions\.assume|\bassumeTrue\s*\(|\bassumeFalse\s*\(/;

const ASSERTION = /\bassert\w*\s*\(|\bassertThat\b|\bassertThrows\b|\bverify\s*\(|\bexpect\s*\(|\bfail\s*\(|\.should\b|StepVerifier|andExpect\s*\(/;

// Returns the bodies of test methods/blocks in a test file (heuristic brace scanner).
function testBodies(text) {
  const bodies = [];
  const starts = /@(Test|ParameterizedTest|RepeatedTest)\b|(?<![.\w$])(it|test)\s*\(/g;
  for (const match of text.matchAll(starts)) {
    const open = text.indexOf('{', match.index);
    if (open < 0) continue;
    let depth = 0;
    for (let i = open; i < text.length; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}' && --depth === 0) {
        bodies.push({ line: text.slice(0, match.index).split('\n').length, body: text.slice(open, i + 1) });
        break;
      }
    }
  }
  return bodies;
}

export function countTests(text) {
  return {
    tests: (text.match(/@(Test|ParameterizedTest|RepeatedTest)\b|^\s*(it|test)\s*\(/gm) ?? []).length,
    assertions: (text.match(new RegExp(ASSERTION.source, 'g')) ?? []).length,
  };
}

export function testsWithoutAssertions(text) {
  return testBodies(text).filter(({ body }) => !ASSERTION.test(body)).map(({ line }) => line);
}
