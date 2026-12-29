import { expect, test } from 'bun:test';
import { CAR_SPEC, TRUCKS, TYRES } from '../../src/contracts.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { Car } from '../../src/gfx/car.ts';
import { CarModel, MAX_MATERIALS } from '../../src/gfx/carmodel.ts';
import { Device } from '../../src/gfx/gl.ts';
import { parseGLB, type Part } from '../../src/gfx/glb.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import { matadorTyres } from '../../src/gfx/monsters/wheel.ts';
import { MONSTERS } from '../../src/shared/monsters.ts';
import { truckPatterns, truckTyres } from '../../src/gfx/trucktyres.ts';
import { plugIn, unplug } from './fakecard.ts';

// A sharp edge or the seam in the picture has two sets of corners. Match by place, to a micron.
function closed({ position: p, normal: n, index }: Part) {
  const ids = new Map<string, number>(), at: number[] = [], edges = new Set<number>();
  for (let i = 0; i < p.length; i += 3) {
    const key = [0, 1, 2].map(k => Math.round(p[i + k] * 1e6)).join();
    if (!ids.has(key)) ids.set(key, ids.size); at.push(ids.get(key)!);
  }
  let volume = 0, least = Infinity;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3; let dot = 0;
    for (let k = 0; k < 3; k++) {
      const u = (k + 1) % 3, v = (k + 2) % 3, x = at[index[i + k]], y = at[index[i + u]];
      if (!edges.delete(y * ids.size + x)) { const edge = x * ids.size + y; if (edges.has(edge)) throw Error('edge twice in the same direction'); edges.add(edge); }
      const area = (p[b + u] - p[a + u]) * (p[c + v] - p[a + v]) - (p[b + v] - p[a + v]) * (p[c + u] - p[a + u]);
      volume += p[a + k] * area; dot += (n[a + k] + n[b + k] + n[c + k]) * area;
    }
    least = Math.min(least, dot);
  }
  expect(edges.size).toBe(0); expect(least).toBeGreaterThan(0); expect(volume).toBeGreaterThan(0);
}

// Height of the centre and inside radius of the round wings in art/trucks. The two flat beds have no rear arch.
const arches = { daft: [.86, 1], leek: [.68, .84], grandad: [.62, .782], millepiedi: [.72, .88], kitchensink: [.72, .87] };
for (const id of TRUCKS) test(id + ' carries three closed sets at the rolling radius, including at full lock and bump', async () => {
  const spec = CAR_SPEC[id], { chassis, steering } = tuningFor(id), [height, arch] = arches[id];
  for (const [level, suffix] of ['', '_lod1', '_lod2'].entries()) {
    const nodes = parseGLB(await Bun.file(`assets/car/${id}/car${suffix}.glb`).arrayBuffer()), wheels = nodes.filter(n => n.name.startsWith('wheel_'));
    const sets = truckTyres(wheels, spec, spec.radius === .6 ? .33 : .35, level);
    for (const group of sets) {
      expect(group.map(n => n.name)).toEqual(wheels.map(n => n.name));
      for (const part of group[0].parts) {
        closed(part);
        const p = part.position; let far = 0, reach = 0, wide = 0;
        for (let i = 0; i < p.length; i += 3) {
          const x = Math.abs(p[i]), r = Math.hypot(p[i + 1], p[i + 2]);
          far = Math.max(far, r); wide = Math.max(wide, x);
          // Project every circle traced by a spinning corner onto the side of the lorry, at either lock.
          for (let j = 0; j <= 32; j++) {
            const a = j * Math.PI / 64;
            reach = Math.max(reach, Math.hypot(spec.radius + chassis.bump - height + r * Math.cos(a), x * Math.sin(steering.lock) + r * Math.sin(a) * Math.cos(steering.lock)));
          }
        }
        expect(wide).toBeLessThan(spec.tyre + .055); expect(reach).toBeLessThan(arch);
        if (!part.material.startsWith('ring_')) expect(far).toBeCloseTo(spec.radius, 6);
        if (id !== 'grandad' && id !== 'leek') expect(spec.radius + chassis.bump - height + far).toBeLessThan(arch);
      }
    }
  }
});

test('the same mould takes a wide tyre on a smaller rim', () => {
  for (let level = 0; level < 3; level++) {
    for (const group of truckPatterns(.725, .303, .30, level)) for (const part of group) {
      closed(part);
      const p = part.position; let far = 0;
      for (let i = 1; i < p.length; i += 3) far = Math.max(far, Math.hypot(p[i], p[i + 1]));
      if (!part.material.startsWith('ring_')) expect(far).toBeCloseTo(.725, 6);
    }
  }
});

test('the short Matador keeps its chevrons, an unbroken ring seat and the old rolling radius on all three sets', () => {
  const { radius, tyre } = CAR_SPEC.moonster;
  for (const level of [0, 1, 2]) {
    const wheels = assemble('moonster', level).nodes.filter(n => n.name.startsWith('wheel_'));
    const sets = matadorTyres(wheels, level);
    expect(wheels).toHaveLength(4);
    expect(sets[0][0].parts[0]).toBe(wheels[0].parts.find(p => p.material === 'tyre')!);
    expect(sets[4][0].parts).toHaveLength(2);
    for (const [i, group] of sets.entries()) {
      expect(group.map(n => n.name)).toEqual(wheels.map(n => n.name));
      const ring = i === 1 || i === 2 || i === 5;
      for (const p of group[0].parts) {
        closed(p);
        let far = 0, wide = 0, low = Infinity;
        for (let j = 0; j < p.position.length; j += 3) {
          const r = Math.hypot(p.position[j + 1], p.position[j + 2]), x = Math.abs(p.position[j]);
          far = Math.max(far, r); wide = Math.max(wide, x); low = Math.min(low, r);
          if (ring) expect(Math.abs(x - tyre)).toBeLessThan(.003);
        }
        // The body checker sweeps this cylinder from full droop to the stop and at both locks.
        expect(wide).toBeLessThanOrEqual(tyre + (p.material === 'metal_bright' ? .04 : .0021));
        if (ring) { expect(low).toBeGreaterThan(.75 * radius); expect(far).toBeLessThan(.80 * radius); }
        else expect(far).toBeCloseTo(radius, 6);
        if (p.material === 'tyre') expect(low).toBeLessThan(.245);
      }
    }
  }
});

test('the rims and the chosen tread make one run of triangles, with or without a ring', async () => {
  const device = new Device(plugIn());
  try {
    for (const id of MONSTERS) {
      const m = await CarModel.load(device, id); await m.whole;
      expect(m.lods.every(l => !l.sets.length)).toBeTrue(); m.dispose();
    }
    for (const id of [...TRUCKS, 'moonster'] as const) {
      const model = await CarModel.load(device, id); await model.whole;
      expect(model.names.length).toBeLessThanOrEqual(MAX_MATERIALS);
      const draws: number[][] = [], rig = { copies: 3 }, ghostRig = { copies: 2 };
      const car = Object.assign(Object.create(Car.prototype), { ghostRig, r: { g: { cull() {}, draw(_mesh: unknown, ...args: number[]) { draws.push(args); } } } });
      for (const [level, { wheels, sets, belly }] of model.lods.entries()) {
        expect(sets[0]).toBe(wheels[0]); expect(sets.at(-1)).toBe(belly[0]);
        expect(sets[6] - sets[5]).toBe(wheels.at(-1)! - wheels[0]);
        TYRES.forEach((_, i) => {
          for (const [ring, [a, b]] of model.pieces[i].entries()) {
            draws.length = 0; car.tyres = [i, ring]; car.drawSolid({ f() {} }, model, rig, level);
            expect(draws).toEqual([[1, 0, wheels[0]], [3, sets[a], sets[b] - sets[a]]]);
            expect(sets[b]).toBeGreaterThan(sets[a]);
            expect([0, 5].filter(k => a <= k && k < b)).toHaveLength(1);
            expect([1, 4, 6].filter(k => a <= k && k < b)).toEqual([[1, 4, 6][i]]);
            expect([2, 3, 7].filter(k => a <= k && k < b)).toEqual(ring ? [[2, 3, 7][i]] : []);
          }
        });
        draws.length = 0; car.drawSolid({ f() {} }, model, ghostRig, level);
        expect(draws).toEqual([[1, 0, wheels[0]], [2, sets[0], sets[2] - sets[0]]]);
      }
      model.dispose();
    }
  } finally { unplug(); }
});
