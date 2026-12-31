import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { CAR_SPEC, ALL_CARS } from '../../src/contracts.ts';
import { CarModel, outline } from '../../src/gfx/carmodel.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { Device } from '../../src/gfx/gl.ts';
import { quad } from '../../src/shared/quads.ts';
import { frameOf } from '../../src/shared/bikes.ts';
import { plugIn, unplug } from './fakecard.ts';

/** a tyre 20 cm wide: `rings` = how far across and how far out, all the way round */
const tyre = (rings: [number, number][]) => Float32Array.from(rings.flatMap(([x, r]) => Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).flatMap(a => [x, r * Math.sin(a), r * Math.cos(a)])));

test('the road tyre is the gravel tyre with its grooves filled', () => {
  // blocks out to 32 cm, grooves 8 mm deep between them, a shoulder that falls away, the side wall
  const rings: [number, number][] = [[0, .32], [.02, .312], [.04, .32], [.06, .311], [.08, .318], [.1, .306], [.1, .25]], o = outline(tyre(rings)), at = (ring: number) => [o.under[ring * 24], o.lean[ring * 24]];
  expect(o.radius).toBeCloseTo(.32, 5); expect(o.half).toBeCloseTo(.1, 5);
  expect(at(0)).toEqual([0, 1]); expect(at(1)).toEqual([80, 1]); expect(at(2)[0]).toBe(0);
  expect(at(3)[0]).toBeWithin(79, 82); expect(at(4)[0]).toBe(0); expect(at(5)[1]).toBeGreaterThan(at(3)[1]); // leans more towards the edge
  expect(at(6)).toEqual([0, 0]); // the side wall is not tread
});

// the first wheel with a tyre: a sidecar outfit has only one at the front, a board only one altogether, a tank none and the Plinth wears solid stone
for (const id of ALL_CARS) if (id !== 'fishtank') for (const file of ['car', 'car_lod1', 'car_lod2']) {
  const path = `assets/car/${id}/${file}.glb`;
  if (existsSync(path)) test(`${id} ${file}: a string round the tyre lies close to it`, () => {
    const raw = readFileSync(path), nodes = parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer), part = nodes.filter(n => n.name.startsWith('wheel_') || n.name === 'hub').flatMap(n => n.parts).find(p => p.material === (id === 'soletrader' ? 'basalt' : 'tyre'))!, o = outline(part.position);
    const { radius, tyre } = CAR_SPEC[id]; expect(Math.abs(o.radius - radius)).toBeLessThan(.03); expect(Math.abs(o.half - tyre)).toBeLessThan(.04); // a tractor's are half as big again
    let tread = 0; for (let i = 0; i < o.lean.length; i++) if (o.lean[i]) { tread++; expect(o.under[i]).toBeLessThan(230); expect(Math.hypot(part.position[i * 3 + 1], part.position[i * 3 + 2]) + o.under[i] / 1e4).toBeLessThan(o.radius + 1e-3); }
    expect(tread / o.lean.length).toBeWithin(.15, .98);
  });
}

// Cricket and Ladybird wore gravel tyres whatever one chose: their back wheels are wider, and the picture knew one size only
test('a car that is wider behind shows road and snow tyres like any other, each axle in its own size; tractors, quads and solo bikes have shapes of their own', async () => {
  const device = new Device(plugIn()), wider: string[] = [];
  try {
    for (const id of ALL_CARS) if (CAR_SPEC[id].rear || id === 'vesper') {
      const model = await CarModel.load(device, id); await model.whole; expect(model.shaped, id).toBe(id === 'bull' || quad(id) || !!frameOf(id)); if (model.shaped) continue;
      const { radius, tyre, rear } = CAR_SPEC[id], [r, h, back, wide] = model.tread; if (!rear) { expect([back, wide]).toEqual([r, h]); continue; }
      wider.push(id); [radius, tyre, ...rear].forEach((v, i) => expect(Math.abs(v - model.tread[i]!), `${id} ${i}`).toBeLessThan(.002));
    }
    expect(wider.sort()).toEqual(['cricket', 'flipflop', 'ladybird', 'longstory']);
  } finally { unplug(); }
});
