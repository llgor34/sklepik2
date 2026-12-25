// Shared detection patterns: secret files and secret values.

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

const SECRET_VALUES = [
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
