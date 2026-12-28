import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CAR_SPEC, TYRES } from '../../src/contracts.ts';
import { BIKE_PIECE_OF, bikeTyres } from '../../src/gfx/biketyres.ts';
import { MAX_MATERIALS } from '../../src/gfx/carmodel.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { FRAME, frameOf, type Bike } from '../../src/shared/bikes.ts';

const wheels = (id: Bike, file: string) => { const raw = readFileSync(`assets/car/${id}/${file}.glb`); return parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer).map(n => ({ ...n, name: n.name.slice(0, 8) /* without _lod1 */ })).filter(n => /^wheel_[FR][LR]$/.test(n.name)); };

test('three kinds, each with and without its ring, and each is one piece', () => {
  expect(BIKE_PIECE_OF).toHaveLength(TYRES.length); expect(new Set(BIKE_PIECE_OF.flat().map(String)).size).toBe(6);
  for (const [plain, ringed] of BIKE_PIECE_OF) { expect(plain[1] - plain[0]).toBe(1); expect(ringed[1] - ringed[0]).toBe(2); expect(ringed[0]).toBeLessThanOrEqual(plain[0]); expect(ringed[1]).toBeGreaterThanOrEqual(plain[1]); }
});

for (const id of Object.keys(FRAME) as Bike[]) ['car', 'car_lod1', 'car_lod2'].forEach((file, level) => test(`${id}, ${file}: its own tyres stay, the two other kinds fit both wheels and face outwards`, () => {
  const all = wheels(id, file), own = frameOf(id)!.road ? 1 : 0, spec = CAR_SPEC[id], sets = bikeTyres(all, spec, own, level); expect(sets).toHaveLength(6);
  const shape = (k: number) => sets[BIKE_PIECE_OF[k]![0][0]]!, count = (k: number) => shape(k).flatMap(n => n.parts).reduce((s, p) => s + p.index.length / 3, 0);
  for (const group of sets) expect(group.map(n => n.name)).toEqual(['wheel_FL', 'wheel_RL']);
  for (const [i, n] of shape(own).entries()) for (const [k, p] of n.parts.entries()) expect(p).toBe(all.filter(w => w.parts.some(q => q.material === 'tyre'))[i]!.parts.filter(q => q.material === 'tyre')[k]!);
  TYRES.forEach((kind, k) => { const [a, b] = BIKE_PIECE_OF[k]![1]; expect(new Set(sets.slice(a, b).flatMap(g => g.flatMap(n => n.parts.map(p => p.material))))).toContain(`ring_${kind}`); expect(count(k)).toBeLessThan([9800, 4700, 760][level]!); });
  for (const [k, group] of sets.entries()) for (const n of group) {
    const [r, half] = n.name[6] === 'F' ? [spec.radius, spec.tyre] : spec.rear ?? [spec.radius, spec.tyre]; let far = 0, wide = 0;
    for (const p of n.parts) {
      expect(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite)).toBe(true); expect(Math.max(...p.index)).toBeLessThan(p.position.length / 3);
      for (let i = 0; i < p.position.length; i += 3) { far = Math.max(far, Math.hypot(p.position[i + 1]!, p.position[i + 2]!)); wide = Math.max(wide, Math.abs(p.position[i]!)); }
      if (k === 1 + own) continue; let wrong = 0;
      for (let i = 0; i < p.index.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => p.index[i + j]! * 3), e = (q: number, j: number) => p.position[q + j]! - p.position[a! + j]!, m = (j: number) => p.normal[a! + j]! + p.normal[b! + j]! + p.normal[c! + j]!; if ((e(b!, 1) * e(c!, 2) - e(b!, 2) * e(c!, 1)) * m(0) + (e(b!, 2) * e(c!, 0) - e(b!, 0) * e(c!, 2)) * m(1) + (e(b!, 0) * e(c!, 1) - e(b!, 1) * e(c!, 0)) * m(2) < -1e-12) wrong++; }
      expect(wrong).toBe(0);
    }
    if (k === 0 || k === 3 || k === 5) expect(far).toBeLessThan(r - .012); else expect(far).toBeWithin(r - .004, r + .005); // it stands on the road and not in it
    expect(wide).toBeLessThan(half + .014);
  }
}));

test('with all three kinds of tyres every bike still has room in the table of materials', () => {
  for (const id of Object.keys(FRAME) as Bike[]) {
    const names = new Set<string>(); ['car', 'car_lod1', 'car_lod2'].forEach((file, level) => { const all = wheels(id, file); for (const n of [...all, ...bikeTyres(all, CAR_SPEC[id], frameOf(id)!.road ? 1 : 0, level).flat()]) for (const p of n.parts) names.add(p.material); });
    expect(names.size, id).toBeLessThanOrEqual(MAX_MATERIALS);
  }
});
