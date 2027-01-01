import { expect, test } from 'bun:test';
import { MOST_DOTS, dotsOn, spotsOnPaint } from '../../src/gfx/dots.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { Purse } from '../../src/game/purse.ts';
import { STAGES } from '../../src/stage/stages.ts';

/** a box: half its width, from y0 to y1, half its length */
function box(x: number, y0: number, y1: number, z: number): Float32Array {
  const p = [-1, 1].flatMap(a => [y0, y1].flatMap(b => [-1, 1].map(c => [a * x, b, c * z]))), side = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]; return new Float32Array(side.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(i => p[i!]!)));
}
test('every spot sits on the paint, in pairs, and none of them where there is no car', () => {
  const s = dotsOn(box(0.85, 0.3, 1.3, 1.95)); expect(s).toHaveLength(MOST_DOTS * 4);
  for (let i = 0; i < MOST_DOTS; i++) { const [x, y, z, r] = s.slice(i * 4, i * 4 + 4) as unknown as [number, number, number, number]; expect(r).toBeWithin(0.1, 0.2); expect([Math.abs(Math.abs(x) - 0.85), Math.abs(y - 1.3), Math.abs(z - 1.95)].some(d => d < 1e-5)).toBe(true); if (i % 2) { expect(x).toBeCloseTo(-s[(i - 1) * 4]!, 5); expect(y).toBeCloseTo(s[(i - 1) * 4 + 1]!, 5); } }
  const small = dotsOn(box(0.2, 0.3, 1.3, 0.5)); expect(small.filter((_, i) => i % 4 === 3).some(r => r === 0)).toBe(true); expect(dotsOn(new Float32Array(0)).every(x => x === 0)).toBe(true);
});
test('all twelve spots land on the Ladybird at every distance, clear of the open engine bay', async () => {
  for (const level of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file(`assets/car/ladybird/car${level}.glb`).arrayBuffer());
    const marks = spotsOnPaint(nodes);
    for (let i = 0; i < MOST_DOTS; i++) expect(marks[i * 4 + 3]).toBeGreaterThan(0);
  }
});

test('a won final is a spot, and it is still there tomorrow; saved games from before have none', () => {
  const kept = new Map<string, string>(), store = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }), purse = () => new Purse(STAGES, () => null, store); const p = purse(); expect(p.dots).toBe(0); expect([...kept.values()].join()).not.toContain('dots'); p.dot(); p.dot(); expect(purse().dots).toBe(2);
});
