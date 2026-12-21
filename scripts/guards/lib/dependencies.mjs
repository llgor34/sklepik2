// Reads dependency coordinates from package.json / pom.xml and checks that a new
// package really exists (and how old it is) before the user approves it.
import { spawnSync } from 'node:child_process';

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

export function npmInfo(spec) {
  const result = spawnSync('npm', ['view', spec, 'name', 'version', 'time.created', 'scripts.preinstall', 'scripts.install', 'scripts.postinstall', '--json'], {
    encoding: 'utf8',
    timeout: 8000,
    shell: process.platform === 'win32',
  });
  if (result.error || result.status === null) return { verified: false, note: 'existence not verified (npm unreachable)' };
  if (/E404|404 Not Found|is not in this registry/.test(`${result.stdout}${result.stderr}`)) return { verified: true, exists: false, note: 'does NOT exist on npm' };
  try {
    let data = JSON.parse(result.stdout || '{}');
    if (Array.isArray(data)) data = data[data.length - 1] ?? {};
    const created = data['time.created'] ? new Date(data['time.created']) : null;
    const days = created ? Math.floor((Date.now() - created.getTime()) / 86400000) : null;
    const scripts = ['scripts.preinstall', 'scripts.install', 'scripts.postinstall'].filter((key) => data[key]).map((key) => `${key.slice(8)}: ${data[key]}`);
    const age = days === null ? 'age unknown' : `first published ${days} days ago${days < 90 ? ' (NEW PACKAGE — check carefully)' : ''}`;
    return { verified: true, exists: true, note: `${data.name}@${data.version}, ${age}${scripts.length ? `; install scripts: ${scripts.join(' | ')}` : ''}` };
  } catch {
    return { verified: false, note: 'existence not verified (unreadable npm answer)' };
  }
}

export async function mavenInfo(coordinate) {
  const [group, artifact] = coordinate.split(':');
  if (!group || !artifact || coordinate.startsWith('property:')) return { verified: false, note: 'property change' };
  const url = `https://repo1.maven.org/maven2/${group.replace(/\./g, '/')}/${artifact}/maven-metadata.xml`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (response.status === 404) return { verified: true, exists: false, note: 'does NOT exist on Maven Central' };
    const xml = await response.text();
    const latest = xml.match(/<release>([^<]+)<\/release>/)?.[1] ?? xml.match(/<latest>([^<]+)<\/latest>/)?.[1];
    const updated = xml.match(/<lastUpdated>(\d{8})/)?.[1];
    return { verified: true, exists: true, note: `on Maven Central, latest ${latest ?? '?'}${updated ? `, updated ${updated}` : ''}` };
  } catch {
    return { verified: false, note: 'existence not verified (Maven Central unreachable)' };
  }
}
