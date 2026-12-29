import { expect, test } from 'bun:test';
import { CAR_SPEC, TYRES } from '../../src/contracts.ts';
import { MAX_MATERIALS } from '../../src/gfx/carmodel.ts';
import { PIECE_OF } from '../../src/gfx/farmtyres.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { quadTyres } from '../../src/gfx/quadtyres.ts';
import { QUADS, type Quad } from '../../src/shared/quads.ts';

for (const id of Object.keys(QUADS) as Quad[]) test(`${id} wears the right tyres on every axle, with or without the ring`, async () => {
  const spec = CAR_SPEC[id], materials = new Set<string>();
  for (const [level, file] of ['car', 'car_lod1', 'car_lod2'].entries()) {
    const nodes = parseGLB(await Bun.file(`assets/car/${id}/${file}.glb`).arrayBuffer()), wheels = nodes.filter(n => /^wheel_[FRM][LR]/.test(n.name)), sets = quadTyres(wheels, spec, level);
    for (const n of [...nodes, ...sets.flat()]) for (const p of n.parts) materials.add(p.material);
    expect(wheels).toHaveLength(id === 'six' ? 6 : 4);
    for (const group of sets) expect(group.map(n => n.name)).toEqual(wheels.map(n => n.name));
    for (const [i, wheel] of wheels.entries()) {
      const parts = ([a, b]: readonly [number, number]) => sets.slice(a, b).flatMap(group => group[i]!.parts);
      const stock = wheel.parts.filter(p => p.material === 'tyre');
      for (const [k, kind] of TYRES.entries()) {
        const [plain, ringed] = PIECE_OF[k]!, tyre = parts(plain);
        expect(parts(ringed).filter(p => p.material.startsWith('ring_')).map(p => p.material)).toEqual(['ring_' + kind]);
        expect(tyre.map(p => p.material)).toEqual(kind === 'road' ? ['tyre', 'slick'] : kind === 'snow' && level < 2 ? ['tyre', 'steel_worn'] : ['tyre']);
        if (kind !== 'road') expect(tyre[0]).toBe(stock[0]);
        const [r, w] = wheel.name[6] !== 'F' && spec.rear || [spec.radius, spec.tyre]; let far = 0, wide = 0;
        for (const p of tyre) {
          expect(p.normal.every(Number.isFinite)).toBe(true); expect(Math.max(...p.index)).toBeLessThan(p.position.length / 3);
          for (let j = 0; j < p.position.length; j += 3) { far = Math.max(far, Math.hypot(p.position[j + 1]!, p.position[j + 2]!)); wide = Math.max(wide, Math.abs(p.position[j]!)); }
        }
        expect(wide).toBeCloseTo(w, 4); expect(far).toBeWithin(r - (level > 1 ? .02 : .004), r + .009);
        if (kind === 'snow' && level < 2) expect(far).toBeGreaterThan(r);
      }
    }
  }
  expect(materials.size).toBeLessThanOrEqual(MAX_MATERIALS);
});
