import { describe, expect, test } from 'bun:test';
import type { Ground, RoadData, StageData, VehicleState } from '../../src/contracts.ts';
import { hopRate, trailOf } from '../../src/gfx/animals/hop.ts';
import { live, makeAnimal } from '../../src/gfx/animals/mind.ts';
import { heightOf, makeRig, POSE_STRIDE, strideRate, writePose } from '../../src/gfx/animals/pose.ts';
import { rest, restingOn } from '../../src/gfx/animals/rest.ts';
import { SPECIES, type RigFile } from '../../src/gfx/animals/species.ts';

/** Kangaroos and crocodiles, without their models: the measurements are those of art/place_outback/beasts.py */
const joints = new Array(72).fill(0), put = (b: number, x: number, y: number, f: number) => { joints[b * 3] = x; joints[b * 3 + 1] = y; joints[b * 3 + 2] = -f; };
put(0, 0, 0.66, -0.10); put(1, 0, 1.09, 0.21); put(2, 0, 1.205, 0.262); put(3, 0, 1.32, 0.298); put(7, 0, 0.54, -0.27); put(8, 0, 0.135, -0.765);
for (const [n, q] of [[9, -1], [12, 1]] as const) { put(n, 0.105 * q, 1.03, 0.235); put(n + 1, 0.145 * q, 0.885, 0.232); put(n + 2, 0.115 * q, 0.80, 0.362); }
for (const [n, q] of [[15, -1], [18, 1]] as const) { put(n, 0.115 * q, 0.66, -0.10); put(n + 1, 0.17 * q, 0.47, 0.165); put(n + 2, 0.135 * q, 0.11, -0.16); }
const roo: RigFile = { height: 1.6, legs: [0.35, 0.66], eye: [0.05, 1.378, -0.385], base: [0.42, 0.30, 0.13], mouth: [0, 1.284, -0.567], joints }, k = SPECIES.kangaroo, flat: Ground = { height: () => 0, sample: (_x, _z, hit) => hit };
const car = (x: number, z: number, vz: number) => ({ pos: [x, 0, z], vel: [0, 0, vz], d: 0 }) as unknown as VehicleState;
/** a road along -z, nine metres wide */
const N = 900, road = { count: N, s0: -90, length: 700, x: new Float32Array(N), y: new Float32Array(N), z: Float32Array.from({ length: N }, (_, i) => 90 - i), psi: new Float32Array(N), halfL: new Float32Array(N).fill(4.5), halfR: new Float32Array(N).fill(4.5) } as unknown as RoadData, stage = { road } as StageData;

describe('kangaroos', () => {
  test('both feet come down flat, push off, and the body flies in between', () => {
    const rig = makeRig(roo, k), d = new Float32Array(POSE_STRIDE), a = makeAnimal(k, 5, 0, 0, 0, [0, 0]); a.scale = 1; a.speed = 12.5; a.act = 0; a.feed = 0; let least = 1e9, most = -1e9, down = 0, last = NaN, jump = 0;
    for (let i = 0; i <= 200; i++) {
      a.stride = 3 + i / 200; writePose(d, 0, a, rig, 0, true); const toe = heightOf(d, 0, 17, -0.13, 0, -0.30) + d[1]!, heel = heightOf(d, 0, 17, -0.13, 0, 0.16) + d[1]!, low = Math.min(toe, heel); least = Math.min(least, low); most = Math.max(most, d[1]!); if (low < 0.015) down++; if (last === last) jump = Math.max(jump, Math.abs(d[1]! - last)); last = d[1]!;
    }
    expect(least).toBeGreaterThan(-0.06); expect(most).toBeGreaterThan(0.3); expect(most).toBeLessThan(0.9); expect(down / 201).toBeGreaterThan(0.25); expect(down / 201).toBeLessThan(0.45); expect(jump).toBeLessThan(0.05);
  });
  test('they always hop to the same beat, and the faster the longer', () => { const rig = makeRig(roo, k); for (const v of [4, 8, 12.5]) expect(v * strideRate(k, rig, 1, v)).toBeCloseTo(1.5, 5); expect(1 / hopRate(12.5)).toBeGreaterThan(8); expect(hopRate(0)).toBeLessThan(2); });

  const mob = (over: boolean) => Array.from({ length: 5 }, (_, i) => { const x = 14 + i * 1.7, z = -200 + i * 2.2, a = makeAnimal(k, 17 + i * 31, x, z, 0, [x, z]), w = trailOf(stage, flat, x, z, 200, over, () => true, () => true); expect(w).not.toBeNull(); a.trail = w!.points; a.cross = w!.cross; return a; });
  for (const over of [false, true]) for (const v of [12, 25, 40, 55]) test(`${over ? 'over the road' : 'beside the road'} when a car comes with ${v} m/s: seen, and never near`, () => {
    const all = mob(over), from = all.map(a => a.z); let least = 1e9, late = 1e9, far = 0;
    for (let z = 60; z > -620; z -= v / 60) { const c = car(0, z, -v); for (const a of all) { live(a, flat, 1 / 60, c, false); least = Math.min(least, Math.hypot(a.x, a.z - z)); if (over && Math.abs(a.x) < 5.5 && a.z < z) late = Math.min(late, (z - a.z) / v); } }
    all.forEach((a, i) => { far = Math.max(far, Math.abs(a.z - from[i]!)); }); expect(least).toBeGreaterThan(over ? 6 : 9); if (over) expect(late).toBeGreaterThan(0.9); if (!over || v < 45) expect(far).toBeGreaterThan(25); // whoever has not time enough stays where it is
  });
  test('the next car finds them at the other end, and they come back', () => {
    const all = mob(false), home = all.map(a => a.z); for (const turn of [0, 1]) { for (let z = turn ? 0 : 60; z > -620; z -= 0.5) for (const a of all) live(a, flat, 1 / 60, car(0, z, -30), false); for (let i = 0; i < 1200; i++) for (const a of all) live(a, flat, 1 / 60, null, false); if (turn) all.forEach((a, i) => expect(Math.abs(a.z - home[i]!)).toBeLessThan(14)); }
  });
});

describe('crocodiles', () => {
  test('open their mouths when somebody comes, and shut them before he is there', () => {
    const st = { props: [{ type: 'beast:croc', x: 14, y: 0, z: 0, yaw: 0, s: 0, d: 0, seed: 12, path: [0, 0] }] } as unknown as StageData, [a] = restingOn(st, SPECIES, () => true); let wide = 0, at = 0;
    for (let z = 160; z > -40; z -= 0.4) { rest(a!, 1 / 60, car(0, z, -24), false); wide = Math.max(wide, a!.fright); if (z > 0 && z < 3) at = a!.fright; } expect(wide).toBeGreaterThan(0.8); expect(at).toBeLessThan(0.1);
  });
});
