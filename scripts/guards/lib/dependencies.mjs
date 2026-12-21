// Reads dependency coordinates from package.json / pom.xml and checks that a new
// package really exists (and how old it is) before the user approves it.
// Lookups use HTTPS only (no child processes, no shell) and are validated first.

const NPM_NAME = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const MAVEN_PART = /^[A-Za-z0-9_.-]+$/;
export const LOOKUP_DEADLINE_MS = 12000;

export function npmDependencies(text) {
  try {
    const json = JSON.parse(text || '{}');
    const all = {};
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies', 'overrides']) {
      for (const [name, version] of Object.entries(json[field] ?? {})) all[name] = typeof version === 'string' ? version : JSON.stringify(version);
    }
    return all;
  } catch {
    return null;
  }
}

export function mavenDependencies(text) {
  const all = {};
  for (const block of (text ?? '').match(/<(dependency|plugin|parent|extension)>[\s\S]*?<\/\1>/g) ?? []) {
    const tag = (name) => block.match(new RegExp(`<${name}>\\s*([^<]+?)\\s*</${name}>`))?.[1];
    const artifact = tag('artifactId');
    if (artifact) all[`${tag('groupId') ?? 'org.apache.maven.plugins'}:${artifact}`] = tag('version') ?? '(managed)';
  }
  const properties = (text ?? '').match(/<properties>([\s\S]*?)<\/properties>/)?.[1] ?? '';
  for (const match of properties.matchAll(/<([\w.-]*version[\w.-]*)>\s*([^<]+?)\s*<\/\1>/gi)) all[`property:${match[1]}`] = match[2];
  return all;
}

export function dependencyChanges(path, before, after) {
  const read = path.endsWith('pom.xml') ? mavenDependencies : npmDependencies;
  const old = read(before) ?? {};
  const next = read(after);
  if (next === null) return [{ name: path, from: '', to: '(unparseable file)' }];
  return Object.entries(next)
    .filter(([name, version]) => old[name] !== version)
    .map(([name, version]) => ({ name, from: old[name] ?? '', to: version }));
}

// "name", "name@1.2.3", "@scope/name@^2" → { name, version }.
export function splitNpmSpec(spec) {
  const at = spec.lastIndexOf('@');
  return at > 0 ? { name: spec.slice(0, at), version: spec.slice(at + 1) } : { name: spec, version: '' };
}

async function fetchJson(url, signal) {
  const response = await fetch(url, { signal, headers: { accept: 'application/json' } });
  if (response.status === 404) return { missing: true };
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { data: await response.json() };
}

export async function npmInfo(spec, signal = AbortSignal.timeout(LOOKUP_DEADLINE_MS)) {
  const { name, version } = splitNpmSpec(spec);
  if (!NPM_NAME.test(name)) return { verified: true, exists: false, note: `"${name}" is not a valid npm package name` };
  try {
    const registry = 'https://registry.npmjs.org';
    const result = await fetchJson(`${registry}/${name.replace('/', '%2F')}`, signal);
    if (result.missing) return { verified: true, exists: false, note: 'does NOT exist on npm' };
    const data = result.data;
    const chosen = data.versions?.[version] ? version : data['dist-tags']?.latest;
    const manifest = data.versions?.[chosen] ?? {};
    const created = data.time?.created ? new Date(data.time.created) : null;
    const days = created ? Math.floor((Date.now() - created.getTime()) / 86400000) : null;
    const scripts = ['preinstall', 'install', 'postinstall'].filter((key) => manifest.scripts?.[key]).map((key) => `${key}: ${manifest.scripts[key]}`);
    const age = days === null ? 'age unknown' : `first published ${days} days ago${days < 90 ? ' (NEW PACKAGE — check carefully)' : ''}`;
    return { verified: true, exists: true, note: `${name}@${chosen}, ${age}${scripts.length ? `; install scripts: ${scripts.join(' | ')}` : ''}` };
  } catch {
    return { verified: false, note: 'existence not verified (npm registry unreachable)' };
  }
}

export async function mavenInfo(coordinate, signal = AbortSignal.timeout(LOOKUP_DEADLINE_MS)) {
  const [group, artifact] = coordinate.split(':');
  if (!group || !artifact || coordinate.startsWith('property:')) return { verified: false, note: 'property change' };
  if (!MAVEN_PART.test(group) || !MAVEN_PART.test(artifact)) return { verified: true, exists: false, note: 'is not a valid Maven coordinate' };
  const url = `https://repo1.maven.org/maven2/${group.replace(/\./g, '/')}/${artifact}/maven-metadata.xml`;
  try {
    const response = await fetch(url, { signal });
    if (response.status === 404) return { verified: true, exists: false, note: 'does NOT exist on Maven Central' };
    const xml = await response.text();
    const latest = xml.match(/<release>([^<]+)<\/release>/)?.[1] ?? xml.match(/<latest>([^<]+)<\/latest>/)?.[1];
    const updated = xml.match(/<lastUpdated>(\d{8})/)?.[1];
    return { verified: true, exists: true, note: `on Maven Central, latest ${latest ?? '?'}${updated ? `, updated ${updated}` : ''}` };
  } catch {
    return { verified: false, note: 'existence not verified (Maven Central unreachable)' };
  }
}
