import { expect, test } from 'bun:test';
import { MONSTERS } from '../../src/shared/monsters.ts';
import type { Part } from '../../src/gfx/glb.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import helpinghand from '../../src/gfx/monsters/bodies/helpinghand.ts';
import { tile } from '../../src/gfx/monsters/surface.ts';
import { matadorTyres } from '../../src/gfx/monsters/wheel.ts';

// Follow the print across each segment of the sidewall. The vertices either side of the seam
// should meet at the same point in the drawing without stretching a whole word over one segment.
function checkWall({ position: p, uv, index }: Part) {
  let seen = 0, error = 0;
  for (let i = 0; i < index.length; i++) {
    const a = index[i], b = index[i % 3 === 2 ? i - 2 : i + 1], v = uv![a * 2 + 1];
    if (v !== uv![b * 2 + 1] || v === 0 || Math.abs(.5 - v) < .1) continue;
    const x = p[a * 3], y = p[a * 3 + 1], z = p[a * 3 + 2], h = p[b * 3 + 1], d = p[b * 3 + 2];
    const angle = Math.atan2(y * d - z * h, y * h + z * d);
    error = Math.max(error, Math.abs(uv![b * 2] - uv![a * 2] + angle / Math.PI));
    if (x * (v - .5) > 0) seen |= x < 0 ? 1 : 2;
  }
  expect(seen).toBe(3);
  expect(error).toBeLessThan(.00001);
}

test('the mould makes two turns on both walls, including the three tyre choices on the short Matador', () => {
  for (const id of [...MONSTERS, 'moonster'] as const) for (const lod of [0, 1, 2]) {
    const wheels = assemble(id, lod).nodes.filter(n => n.name.startsWith('wheel_'));
    const sets = id === 'moonster' ? matadorTyres(wheels, lod) : [wheels];
    const tyres = sets.flatMap(g => g[0].parts.filter(p => p.material === 'tyre'));
    expect(tyres).toHaveLength(id === 'moonster' ? 3 : 1);
    tyres.forEach(checkWall);
  }
});

test('the bandage and the tyre share a layer on Helping Hand and leave room between the prints', () => {
  const cloth = tile('crepe')!;
  expect(tile('slick')).toBe(cloth);
  for (const lod of [0, 1, 2]) {
    const { nodes, table } = assemble('pogo', lod, helpinghand);
    expect(new Set(Object.keys(table).map(tile).filter(Boolean)).size).toBe(2);
    let firstFold = Infinity, lastRib = -Infinity;
    for (const n of nodes) for (const p of n.parts) {
      if (p.material !== 'crepe' && p.material !== 'slick') continue;
      for (let i = 0; i < p.uv!.length; i += 2) {
        const u = p.uv![i] - Math.floor(p.uv![i]);
        if (p.material === 'crepe') firstFold = Math.min(firstFold, u);
        else lastRib = Math.max(lastRib, u);
      }
    }
    expect(firstFold).toBeLessThan(1);
    expect(lastRib).toBeGreaterThan(0);
    expect((firstFold - lastRib) * cloth.w).toBeGreaterThan(16);
  }
});
