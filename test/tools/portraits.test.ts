import { expect, test } from 'bun:test';
import { parseGLB } from '../../src/gfx/glb.ts';
import { cast } from '../../src/gfx/props/faces.ts';
import { sizeOfWebP } from '../../src/shared/book.ts';
import { portraits } from '../../tools/portraits.ts';

test('each triangle of a face or a hat takes its whole picture with it', async () => {
  const read = (f: string) => Bun.file(new URL('../../assets/props/' + f, import.meta.url)).arrayBuffer();
  const [w, h] = sizeOfWebP(new Uint8Array(await read('people.webp')));
  const nodes = [];
  for (const look of ['wet', 'snow', 'warm'] as const) nodes.push(...cast(parseGLB(await read('crowd-'+look+'.glb')), look));
  const parts = nodes.flatMap(n => n.parts), was = parts.map(p => p.uv!.slice());
  const atlas = portraits(nodes, w, h)!;
  expect(atlas.height).toBeLessThanOrEqual(h/2);
  // Number every pixel. Check the border too, for a hat can be small in the distance.
  const original = new Uint32Array(w*h);
  for (let i = 0; i < original.length; i++) original[i] = i;
  const after = new Uint32Array(atlas.move(new Uint8Array(original.buffer)).buffer);
  let wrong = 0;
  for (const [k,p] of parts.entries()) {
    const a = was[k], b = p.uv!;
    for (let t = 0; t < p.index.length; t += 3) {
      const i = p.index[t]*2, tile = p.color![2*i+3];
      const dx = Math.round((b[i]-a[i])*w), dy = Math.round(b[i+1]*atlas.height-a[i+1]*h);
      for (let j = 0; j < 3; j++) {
        const v = p.index[t+j]*2;
        if (tile === 20 || tile === 79) {
          if (a[v] !== b[v] || a[v+1] !== b[v+1]) wrong++;
          continue;
        }
        const x = a[v]*w, y = a[v+1]*h;
        if (Math.abs(x+dx-b[v]*w) > .001 || Math.abs(y+dy-b[v+1]*atlas.height) > .001) wrong++;
        for (const u of [-4,0,4]) for (const r of [-4,0,4]) {
          const at = (Math.floor(y)+r)*w+Math.floor(x)+u;
          if (after[at+dy*w+dx] !== at) wrong++;
        }
      }
    }
  }
  expect(wrong).toBe(0);
});
