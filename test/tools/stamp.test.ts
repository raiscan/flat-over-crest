import { expect, test } from 'bun:test';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { buildName, buildWords, readBuild, type Build } from '../../src/shared/build.ts';
import { ROOT } from '../../tools/bundle.ts';
import { MADE_OF, buildOf, stampOf, stamped } from '../../tools/stamp.ts';
import { begin, commit, git, put, room } from './repo.ts';

const hash = 'd0866477cb721e9444ce5967af4bba2966ce1475', date = '2026-12-31', change = '3fa9c0d1e2f30415', clean: Build = { hash, date, change: '' };

test('the name on the menu: the day of the commit, seven characters, and what was changed since', () => {
  expect([clean, { ...clean, change }, { ...clean, change: 'live' }, { ...clean, date: '2027-01-02' }, null].map(buildName)).toEqual(
    ['31 Dec 2026 \u00b7 d086647', '31 Dec 2026 \u00b7 d086647+3fa9', '31 Dec 2026 \u00b7 d086647+live', '2 Jan 2027 \u00b7 d086647', 'No build code']);
});

test('what is written can be read again, and nothing else can', () => {
  for (const b of [clean, { ...clean, change }, { ...clean, change: 'live' }]) expect(readBuild(buildWords(b))).toEqual(b);
  expect(buildWords(null)).toBe('');
  for (const words of ['', null, undefined, 'd086647 2026-12-31', `${hash} 31.12.2026`, `${hash} 2026-13-01`, `${hash} ${date} <b>`, `${hash} ${date} ${change} more`]) expect(readBuild(words)).toBeNull();
});

test('a page carries one code, the last one it was given', () => {
  const page = '<!doctype html>\n<html>\n<head>\n<title>x</title>\n</head>\n</html>', twice = stamped(stamped(page, clean), { ...clean, change });
  expect(twice.match(/foc-build/g)).toHaveLength(1); expect(stampOf(twice)).toEqual({ ...clean, change });
  expect(stampOf(page)).toBeNull(); expect(stamped(twice, null)).toBe(page); expect(stamped(page, null)).toBe(page);
});

test('one commit gives one code, however git is set up', () => room(dir => {
  const from = join(dir, 'from'), a = join(dir, 'a'), b = join(dir, 'b'), full = begin(from, { 'src/a.ts': 'one\ntwo\n' });
  git(dir, 'clone', '-q', '-c', 'core.autocrlf=true', '-c', 'core.abbrev=12', from, a); git(dir, 'clone', '-q', '-c', 'core.autocrlf=false', from, b);
  expect(readFileSync(join(a, 'src/a.ts'), 'utf8')).toContain('\r\n'); expect(buildOf(a)).toEqual({ hash: full, date, change: '' }); expect(buildOf(b)).toEqual(buildOf(a));
  put(a, { 'src/a.ts': 'one\r\n2\r\n' }); put(b, { 'src/a.ts': 'one\n2\n' });
  expect(buildOf(a)!.change).toMatch(/^[0-9a-f]{16}$/); expect(buildOf(b)).toEqual(buildOf(a));
  put(b, { 'src/a.ts': 'one\n3\n' }); expect(buildOf(b)!.change).toMatch(/^[0-9a-f]{16}$/); expect(buildOf(b)!.change).not.toBe(buildOf(a)!.change);
}), 20000);

test('only what goes into the game counts as a change', () => room(home => {
  begin(home, { 'src/a.ts': 'a\n', 'src/ui/NOTES.txt': 'a\n' }); put(home, { 'notes.txt': 'x', 'tools/other.ts': 'x', 'docs/idea.md': 'x' }); expect(buildOf(home)!.change).toBe('');
  put(home, { 'src/ui/NOTES.txt': 'b\n', 'src/README.md': 'x', 'assets/fx/SOURCES.md': 'x' }); expect(buildOf(home)!.change).toBe(''); // they lie beside the source and stay there
  put(home, { 'src/a new one.ts': 'b\n' }); const more = buildOf(home)!.change; expect(more).not.toBe('');
  rmSync(join(home, 'src/a.ts')); const less = buildOf(home)!.change; expect(less).not.toBe(''); expect(less).not.toBe(more);
  git(home, 'add', '-A'); expect(buildOf(home)!.change).toBe(less); // whether it has been put forward for the next commit makes no difference
}), 20000);

test('no git, no code', () => room(dir => {
  mkdirSync(join(dir, 'plain/src'), { recursive: true }); expect(buildOf(join(dir, 'plain'))).toBeNull();
  const theirs = join(dir, 'theirs'); begin(theirs, { 'game/src/a.ts': 'a\n' }); expect(buildOf(theirs)).not.toBeNull(); expect(buildOf(join(theirs, 'game'))).toBeNull();
  const young = join(dir, 'young'); mkdirSync(young); git(young, 'init', '-q'); expect(buildOf(young)).toBeNull();
}), 20000);

test('whoever has git show signatures gets the same code', () => room(home => {
  const parent = begin(home, { 'src/a.ts': 'a\n' }), body = git(home, 'cat-file', 'commit', parent), file = join(home, 'signed'), split = body.indexOf('\n\n');
  writeFileSync(file, `${body.slice(0, split)}\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n bm90IGEgcmVhbCBvbmU=\n -----END PGP SIGNATURE-----${body.slice(split)}\n`);
  const signed = git(home, 'hash-object', '-t', 'commit', '-w', file); git(home, 'reset', '-q', '--hard', signed); git(home, 'config', 'log.showSignature', 'true');
  expect(git(home, 'show', '-s', '--format=%H', 'HEAD')).not.toBe(signed); // git does put something in front
  expect(buildOf(home)).toEqual({ hash: signed, date, change: '' });
}), 20000);

test('a code that could not be read again is none', () => room(home => {
  mkdirSync(home, { recursive: true }); git(home, 'init', '-q', '--object-format=sha256'); commit(home, { 'src/a.ts': 'a\n' }); expect(buildOf(home)).toBeNull(); // its hashes have 64 characters
}), 20000);

test('started from a hook of another repository, it still asks about its own folder', () => room(dir => {
  const theirs = join(dir, 'theirs'), plain = join(dir, 'plain'), own = join(dir, 'own'), first = begin(theirs, { 'src/a.ts': 'theirs\n' }); mkdirSync(plain);
  process.env.GIT_DIR = join(theirs, '.git'); process.env.GIT_WORK_TREE = theirs;
  try { expect(buildOf(plain)).toBeNull(); const mine = begin(own, { 'src/a.ts': 'mine\n' }); expect(buildOf(own)!.hash).toBe(mine); } finally { delete process.env.GIT_DIR; delete process.env.GIT_WORK_TREE; }
  expect(git(theirs, 'rev-parse', 'HEAD')).toBe(first);
}), 20000);

test('nothing that the build reads is forgotten', () => {
  const seen = new Set<string>(), look = (file: string): void => {
    if (seen.has(file)) return; seen.add(file);
    for (const { path } of new Bun.Transpiler({ loader: 'ts' }).scanImports(readFileSync(join(ROOT, file), 'utf8'))) { const to = path.startsWith('.') ? relative(ROOT, join(ROOT, dirname(file), path)).replaceAll('\\', '/') : ''; if (to.startsWith('tools/')) look(to); }
  };
  look('tools/build.ts'); expect([...seen].filter(f => !MADE_OF.includes(f))).toEqual([]); expect(MADE_OF.filter(p => !existsSync(join(ROOT, p)))).toEqual([]);
});
