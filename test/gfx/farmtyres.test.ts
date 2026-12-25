import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CAR_SPEC, TYRES } from '../../src/contracts.ts';
import { PIECE_OF, tyreSets } from '../../src/gfx/farmtyres.ts';
import { parseGLB } from '../../src/gfx/glb.ts';

const { radius, rear } = CAR_SPEC.bull, WHEELS = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'];
const wheels = (file: string) => { const raw = readFileSync(`assets/car/bull/${file}.glb`); return parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer).map(n => ({ ...n, name: n.name.slice(0, 8) /* without _lod1 */ })).filter(n => WHEELS.includes(n.name)); };

test('the tractor has three sets of tyres, each with and without its ring, and each is one piece', () => {
  expect(PIECE_OF).toHaveLength(TYRES.length); const seen = PIECE_OF.flatMap(set => set.map(([a, b]) => `${a}-${b}`)); expect(new Set(seen).size).toBe(6);
  for (const [plain, ringed] of PIECE_OF) { expect(ringed[1] - ringed[0]).toBe(plain[1] - plain[0] + 1); for (const [a, b] of [plain, ringed]) { expect(a).toBeLessThan(b); expect(b).toBeLessThanOrEqual(6); } }
});

['car', 'car_lod1', 'car_lod2'].forEach((file, level) => test(`${file}: every set fits its wheels and faces outwards`, () => {
  const all = wheels(file), sets = tyreSets(all, level); expect(sets).toHaveLength(6);
  const names = (k: number, ringed: number) => { const [a, b] = PIECE_OF[k]![ringed]!; return new Set(sets.slice(a, b).flatMap(g => g.flatMap(n => n.parts.map(p => p.material)))); };
  expect([...names(0, 0)]).toEqual(['tyre']); expect([...names(1, 0)].sort()).toEqual(['slick', 'tyre']); expect([...names(2, 0)].sort()).toEqual(['chain', 'steel_worn', 'tyre']);
  TYRES.forEach((kind, k) => { expect([...names(k, 1)].filter(m => !names(k, 0).has(m))).toEqual([`ring_${kind}`]); });
  for (const group of sets) expect(group.map(n => n.name).sort()).toEqual(WHEELS);
  for (const [k, group] of sets.entries()) for (const n of group) {
    const [r, half] = n.name[6] === 'F' ? [radius, CAR_SPEC.bull.tyre] : rear!; let far = 0, wide = 0;
    for (const p of n.parts) {
      expect(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite)).toBe(true); expect(Math.max(...p.index)).toBeLessThan(p.position.length / 3);
      for (let i = 0; i < p.position.length; i += 3) { far = Math.max(far, Math.hypot(p.position[i + 1]!, p.position[i + 2]!)); wide = Math.max(wide, Math.abs(p.position[i]!)); }
    }
    if (k === 1 || k === 3) expect(Math.abs(far - r)).toBeLessThan(k === 3 ? .025 : .012); /* the simplest farm tyre is a little too big */ if (k === 4) expect(far).toBeWithin(r + .005, r + .045); // the chain lies on the bars, not in them
    if (k === 0 || k === 2 || k === 5) expect(far).toBeLessThan(r * .87); expect(wide).toBeLessThan(half + .035);
  }
}));
