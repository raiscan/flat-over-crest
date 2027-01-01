import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC, Surface, type CarId, type Ground, type SceneFrame, type StageData } from '../../src/contracts.ts';
import { newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Build, HANGARS, MASTS, SAYS, WINDOW, build } from '../../src/gfx/airfield.ts';
import { createEffects } from '../../src/gfx/fx/index.ts';
import { AIRS } from '../../src/gfx/places.ts';
import type { Puffs } from '../../src/gfx/fx/puffs.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { Strip } from '../../src/gfx/strip.ts';
import { STRIPS } from '../../src/shared/strip.ts';
import { STAGES } from '../../src/stage/index.ts';
import { plugIn, unplug } from './fakecard.ts';

const ground = { height: () => 0, sample: (_x: number, _z: number, out: Record<string, number>) => Object.assign(out, { y: 0, nx: 0, ny: 1, nz: 0, wet: 0, surface: Surface.Tarmac }) } as unknown as Ground;
const other = STAGES.find(s => s.place === 'terra')!;

test('spinning tyres smoke on the drag strip, and on any other road only those of a truck', async () => {
  const canvas = plugIn();
  try {
    const fx = createEffects(new Renderer(canvas)), car = vehicleState(); let white = 0, dirty = 0; // the description of a puff is written over by the next one, so it is looked at while it is new
    spyOn((fx as unknown as { puffs: Puffs }).puffs, 'add').mockImplementation((...a) => { const s = a[8]; if (s.r > .9 && s.r === s.g && s.g === s.b) white++; else dirty++; });
    const scene = { dt: 1 / 60, camera: newCamera(), car, ghost: null, lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false } as SceneFrame;
    /** white puffs in a second */
    const smoke = async (spec: StageData['spec'], id: CarId, slip: number) => {
      await fx.load({ spec, props: [] } as unknown as StageData, ground); fx.car = CAR_SPEC[id]; car.vel[2] = -8; car.speed = 8;
      for (const w of car.wheels) Object.assign(w, { contact: true, surface: Surface.Tarmac, wet: 0, load: 3300, slipLong: slip, slipLat: 0 });
      white = dirty = 0; for (let i = 0; i < 60; i++) fx.update(scene); return white;
    };
    const strip = STRIPS[0]!, some = await smoke(strip, 'vesper', 6), much = await smoke(strip, 'vesper', 18);
    expect(some).toBeGreaterThan(40); expect(much).toBeGreaterThan(1.5 * some); expect(much).toBeLessThan(4 * 48); // no more than the picture can stand
    expect(await smoke(strip, 'vesper', 1)).toBe(0); expect(dirty).toBe(0); // helped on its way, nothing spins, and it has been swept
    expect(await smoke(other, 'vesper', 18)).toBe(0); expect(dirty).toBeGreaterThan(5); expect(await smoke(other, 'daft', 6)).toBeGreaterThan(100); expect(await smoke(strip, 'daft', 6)).toBe(await smoke(other, 'daft', 6));
  } finally { unplug(); }
}, 20000);

test('the glazed doors face the lanes and leave the open hangars clear', () => {
  const b = new Build(); build(b, SAYS.map(words => words.length * .6));
  expect(b.v.every(Number.isFinite)).toBeTrue();
  expect(b.ix.every(i => i >= 0 && i < b.v.length / 12)).toBeTrue();
  for (const [i, at] of HANGARS.at.entries()) {
    let nearest = Infinity;
    for (let k = 0; k < b.v.length; k += 12) {
      if (b.v[k + 8] !== WINDOW || Math.abs(b.v[k] - HANGARS.x) > 1) continue;
      const d = Math.abs(b.v[k + 2] + at);
      if (d > HANGARS.half) continue;
      expect(b.v[k + 3]).toBeCloseTo(-1);
      nearest = Math.min(nearest, d);
    }
    expect(Number.isFinite(nearest)).toBeTrue();
    if (i < 2) expect(nearest).toBeGreaterThan(8);
    else expect(nearest).toBeLessThan(1);
  }
});

test('only the strip has light from masts for its smoke, and the lamps stand in two rows', () => {
  expect(Object.entries(AIRS).filter(([, a]) => a.masts).map(([k]) => k)).toEqual(['strip_dusk']); expect(MASTS.count % 2).toBe(0);
});

test('fire lights the smoke beside it, as bright as it lights the ground, and nothing is lit once the strip is gone', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), strip = new Strip(r); expect(r.fire).toBeNull(); await strip.load(); expect(r.fire).not.toBeNull();
    const car = vehicleState(); car.pos = [0, .4, -100]; car.shed = [1, 1, 0, 0]; const scene = { car, camera: newCamera(), strip: { car: 'longstory', line: 402, lamp: [5, 5], clock: [1, 1], speed: [50, 50], won: 0 } } as unknown as SceneFrame;
    r.air = { ...r.air, exposure: 1 }; strip.update(scene, 1); const plain = r.fire![3]!; expect(plain).toBeGreaterThan(25); expect(r.fire![7]).toBe(0);
    r.air = { ...r.air, exposure: 1.5 }; strip.update(scene, 1); expect(r.fire![3]).toBeCloseTo(plain / 1.5, 3); // a brighter film needs less light, like the masts'
    strip.unload(); expect(r.fire).toBeNull();
  } finally { unplug(); }
}, 20000);
