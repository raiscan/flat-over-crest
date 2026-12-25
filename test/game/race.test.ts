import { expect, test } from 'bun:test';

test('a race against the computer (race.child.ts)', async () => {
  const p = Bun.spawn([process.execPath, 'test', './test/game/race.child.ts'], { cwd: new URL('../..', import.meta.url).pathname, stdout: 'pipe', stderr: 'pipe' }), said = await new Response(p.stderr).text();
  if (await p.exited) console.error(said); expect(p.exitCode).toBe(0);
}, 60000);
