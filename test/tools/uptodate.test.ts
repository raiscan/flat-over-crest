import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { upToDate } from '../../tools/lan.ts';

test('a game too big for a hosted page still starts at home, one that could not be put together does not', () => {
  const home = mkdtempSync(join(tmpdir(), 'foc-build-')), log = console.log; console.log = () => {};
  try {
    mkdirSync(join(home, 'tools')); const after = (code: number) => { writeFileSync(join(home, 'tools/build.ts'), `process.exitCode = ${code};`); return upToDate(home, join(home, 'dist/web')); };
    expect([after(0), after(3), after(1)]).toEqual([true, true, false]);
  } finally { console.log = log; rmSync(home, { recursive: true, force: true }); }
});
