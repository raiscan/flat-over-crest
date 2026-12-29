import { expect, spyOn, test } from 'bun:test';
import { generateStage, stageById } from '../../src/stage/index.ts';
import { bundle } from '../../tools/bundle.ts';

// Real workers, with the code that the page gets. The land comes from one of them as bare numbers: by the sea its functions are made again here, in the dunes it is raised here, and a drawn lap is begun before anybody asks for it
test('with helpers or without them, it is the same stage to the last bit', async () => {
  const g = globalThis as { __WORKERS__?: Record<string, string> }, code = await bundle('src/stage/worker.ts', { format: 'iife' }), failed = spyOn(console, 'warn');
  for (const id of ['glen-1', 'coast-1', 'dunes-1', 'soggy-1']) {
    const spec = stageById(id)!, alone = await generateStage({ ...spec }); g.__WORKERS__ = { stage: code };
    try { expect(Bun.deepEquals(await generateStage({ ...spec }, undefined, undefined, id === 'soggy-1' ? Promise.resolve() : undefined), alone)).toBe(true); expect(failed).not.toHaveBeenCalled(); } finally { delete g.__WORKERS__; }
  }
}, 240000);
