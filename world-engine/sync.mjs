// Keeps an app's copy of the World Engine in step with the engine's own repository. An app carries its copy in a folder
// (world-engine/), so it builds and deploys without access to that repository. The same script lies in both places.
//
//   node world-engine/sync.mjs check                 is the copy as it was taken? (lists the files changed since)
//   node world-engine/sync.mjs pull [engine folder]  bring the copy up to the engine's present state
//   node world-engine/sync.mjs push [engine folder]  send edits made in the copy back to the engine (source copies only)
//
// and, from the engine's repository, to give an app its first copy:
//
//   node tools/sync.mjs add <app folder> --form source|compiled
//
// A copy is in one of two forms: 'source' (the TypeScript, for an app with a bundler, which can edit it in place) or
// 'compiled' (plain ES modules, for a page that has no build step). engine.json in the copy holds its form, the
// engine's version and a hash of every file.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF = dirname(fileURLToPath(import.meta.url));
const MANIFEST = 'engine.json';
const walk = (d) => readdirSync(d).sort().flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const hash = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16);
const say = (...a) => console.log(...a);
const fail = (m) => { console.error(m); process.exit(1); };
const slash = (p) => p.split(sep).join('/');

/** the files of an engine in a form, as { path in the copy: file on disk } */
async function filesOf(engine, form) {
  const out = {};
  const put = (base, prefix, keep = () => true) => { for (const p of walk(base)) { const r = slash(relative(base, p)); if (keep(r)) out[prefix + r] = p; } };
  if (form === 'source') put(join(engine, 'src'), 'src/');
  else {
    const { build } = await import(pathToFileURL(join(engine, 'tools/build.mjs')).href);
    put(build(join(tmpdir(), `world-engine-${process.pid}`)), '', (r) => /\.(m?js|webp|md)$/.test(r));
  }
  out['sync.mjs'] = join(engine, 'tools/sync.mjs');
  out['README.md'] = join(engine, 'tools/copy-readme.md');
  return out;
}

const read = (copy) => { const p = join(copy, MANIFEST); if (!existsSync(p)) fail(`There is no copy of the engine in ${copy}.`); return JSON.parse(readFileSync(p, 'utf8')); };

/** what differs between a copy and its own list of files */
function drift(copy, m = read(copy)) {
  const here = walk(copy).map((p) => slash(relative(copy, p))).filter((r) => r !== MANIFEST);
  const changed = [], added = [], missing = Object.keys(m.files).filter((r) => !here.includes(r));
  for (const r of here) if (!(r in m.files)) added.push(r); else if (hash(join(copy, r)) !== m.files[r]) changed.push(r);
  return { changed, added, missing, any: changed.length + added.length + missing.length > 0 };
}
const list = (d) => [...d.changed.map((f) => '  changed  ' + f), ...d.added.map((f) => '  added    ' + f), ...d.missing.map((f) => '  missing  ' + f)].join('\n');

async function write(engine, copy, form) {
  const files = await filesOf(engine, form), version = JSON.parse(readFileSync(join(engine, 'package.json'), 'utf8')).version;
  if (existsSync(copy)) for (const p of walk(copy)) if (!(slash(relative(copy, p)) in files)) rmSync(p);
  const hashes = {};
  for (const [r, p] of Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const to = join(copy, r); mkdirSync(dirname(to), { recursive: true });
    if (!existsSync(to) || hash(to) !== hash(p)) cpSync(p, to);
    hashes[r] = hash(p);
  }
  writeFileSync(join(copy, MANIFEST), JSON.stringify({ name: 'world-engine', version, form, files: hashes }, null, 1) + '\n');
  say(`${relative(process.cwd(), copy) || copy}: World Engine ${version} (${form}), ${Object.keys(files).length} files.`);
}

const args = process.argv.slice(2), at = args.indexOf('--form'), form = at < 0 ? null : args.splice(at, 2)[1];
const force = args.includes('--force'), [cmd, where] = args.filter((a) => a !== '--force');
// (from a copy the engine is looked for beside the app; from the engine's own tools/ it is the folder above)
const engineAt = () => { const e = resolve(where ?? join(SELF, '../../World-Engine-Assets/engine')); if (!existsSync(join(e, 'src/index.ts'))) fail(`The engine is not at ${e}. Give its folder: node world-engine/sync.mjs ${cmd} <engine folder>`); return e; };

if (cmd === 'add') {
  if (!where || !['source', 'compiled'].includes(form)) fail('node tools/sync.mjs add <app folder> --form source|compiled');
  await write(dirname(SELF), join(resolve(where), 'world-engine'), form);
} else if (cmd === 'check') {
  const m = read(SELF), d = drift(SELF, m);
  if (!d.any) say(`World Engine ${m.version} (${m.form}): the copy is as it was taken.`);
  else { say(`World Engine ${m.version} (${m.form}): the copy differs from the one that was taken.\n${list(d)}`); if (m.form === 'source') say('Send these changes to the engine with: node world-engine/sync.mjs push'); process.exitCode = 1; }
} else if (cmd === 'pull') {
  const m = read(SELF), d = drift(SELF, m);
  if (d.any && !force) fail(`The copy has changes of its own; push them first, or pull with --force to drop them.\n${list(d)}`);
  await write(engineAt(), SELF, m.form);
} else if (cmd === 'push') {
  const m = read(SELF), d = drift(SELF, m), engine = engineAt();
  if (m.form !== 'source') fail('Only a source copy can be sent back; edit the engine itself and pull.');
  if (!d.any) { say('Nothing to send: the copy is as it was taken.'); process.exit(0); }
  // a file changed on both sides since the copy was taken is left for a person to merge
  const own = (r) => (r === 'sync.mjs' ? join(engine, 'tools/sync.mjs') : r === 'README.md' ? join(engine, 'tools/copy-readme.md') : join(engine, r));
  const both = [...d.changed, ...d.missing].filter((r) => existsSync(own(r)) && hash(own(r)) !== m.files[r] && !(existsSync(join(SELF, r)) && hash(join(SELF, r)) === hash(own(r))));
  if (both.length && !force) fail(`Changed in the engine too since this copy was taken; merge these by hand, or push with --force to overwrite the engine's:\n${both.map((f) => '  ' + f).join('\n')}`);
  for (const r of [...d.changed, ...d.added]) { mkdirSync(dirname(own(r)), { recursive: true }); cpSync(join(SELF, r), own(r)); }
  for (const r of d.missing) rmSync(own(r), { force: true });
  say(`Sent to ${engine}:\n${list(d)}`);
  await write(engine, SELF, 'source');
} else fail('Usage: node world-engine/sync.mjs check | pull [engine folder] | push [engine folder]   (add --force to overwrite)');
