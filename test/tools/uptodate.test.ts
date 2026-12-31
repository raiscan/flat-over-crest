import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { upToDate } from '../../tools/lan.ts';
import { buildOf, stampOf } from '../../tools/stamp.ts';
import { begin, commit, put, room } from './repo.ts';

test('a game too big for a hosted page still starts at home, one that could not be put together does not', () => {
  const home = mkdtempSync(join(tmpdir(), 'foc-build-')), log = console.log; console.log = () => {};
  try {
    mkdirSync(join(home, 'tools')); const after = (code: number) => { writeFileSync(join(home, 'tools/build.ts'), `process.exitCode = ${code};`); return upToDate(home, join(home, 'dist/web')); };
    expect([after(0), after(3), after(1)]).toEqual([true, true, false]);
  } finally { console.log = log; rmSync(home, { recursive: true, force: true }); }
});

/** a game whose builder only writes the page, with its code, and counts how often it was called */
const GAME = { '.gitignore': 'dist/\nbuilds.txt\n', 'README.md': 'a game\n', 'src/a.ts': 'a\n', 'assets/a.txt': 'a\n', 'tools/build.ts': `
  import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'; import { buildOf, stamped } from ${JSON.stringify(join(import.meta.dir, '../../tools/stamp.ts'))};
  mkdirSync('dist/web', { recursive: true }); writeFileSync('dist/web/index.html', stamped('<title>x</title>', buildOf(process.cwd()))); appendFileSync('builds.txt', 'x');` };
const starting = (home: string) => (): number => { const log = console.log; console.log = () => {}; try { expect(upToDate(home, join(home, 'dist/web'))).toBe(true); } finally { console.log = log; } return readFileSync(join(home, 'builds.txt'), 'utf8').length; };

test('a new commit puts the game together again, even one that only changes a document', () => room(dir => {
  const home = join(dir, 'game'), start = starting(home), shown = () => stampOf(readFileSync(join(home, 'dist/web/index.html'), 'utf8')); begin(home, GAME);
  expect([start(), start()]).toEqual([1, 1]); commit(home, { 'README.md': 'a good game\n' }); expect([start(), start()]).toEqual([2, 2]); expect(shown()).toEqual(buildOf(home));
  writeFileSync(join(home, 'dist/web/index.html'), '<title>x</title>'); expect([start(), start()]).toEqual([3, 3]); // a finished game from before there were codes
}), 30000);

test('without git only the age of the files counts, as before', () => room(dir => {
  const home = join(dir, 'game'), start = starting(home); put(home, GAME); expect([start(), start()]).toEqual([1, 1]);
  const soon = new Date(Date.now() + 5000); utimesSync(join(home, 'src/a.ts'), soon, soon); expect(start()).toBe(2);
}), 30000);
