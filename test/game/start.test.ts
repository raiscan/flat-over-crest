import { expect, test } from 'bun:test';

test('starting, changing one\'s mind and leaving (start.child.ts)', async () => {
  const p = Bun.spawn([process.execPath, 'test', './test/game/start.child.ts'], { cwd: `${import.meta.dir}/../..`, stdout: 'pipe', stderr: 'pipe' }), said = await new Response(p.stderr).text();
  if (await p.exited) console.error(said); expect(p.exitCode).toBe(0);
}, 60000);
