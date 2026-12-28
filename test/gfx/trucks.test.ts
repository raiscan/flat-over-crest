/** The models of the trucks (art/trucks): what the game looks for in them, how large they may be, and the third axle, which only one of them has. */
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CAR_SPEC, TRUCKS, type CarId } from '../../src/contracts.ts';
import { TWIN } from '../../src/shared/dressed.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Car } from '../../src/gfx/car.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';

const read = async (id: CarId, file = 'car') => parseGLB(await Bun.file(`assets/car/${id}/${file}.glb`).arrayBuffer()).filter(n => n.parts.length), triangles = (nodes: Node[]) => nodes.reduce((n, q) => n + q.parts.reduce((m, p) => m + p.index.length / 3, 0), 0);

const DRESSED = Object.keys(TWIN) as (keyof typeof TWIN)[];
for (const id of [...TRUCKS, ...DRESSED]) test(`${CAR_SPEC[id].name}: doors, crew, wheels and everything that moves is there at every distance`, async () => {
  let before = ''; for (const [file, most] of [['car', 250000], ['car_lod1', 70000], ['car_lod2', 14100]] as const) {
    const nodes = await read(id, file), names = nodes.map(n => n.name), at = (name: string) => nodes.find(n => n.name === name)!.translation; expect(triangles(nodes), file).toBeLessThan(most); expect(names.length).toBeLessThanOrEqual(57); expect(new Set(names).size).toBe(names.length); expect(new Set(nodes.flatMap(n => n.parts.map(p => p.material))).size).toBeLessThanOrEqual(40);
    for (const name of ['body', 'underbody', 'interior', 'glass', 'lamps', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', 'flap_RL', 'flap_RR', 'axle_F', 'axle_R', 'crew_driver', 'crew_codriver', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed']) expect(names, `${file} ${name}`).toContain(name);
    expect(names.some(n => n.startsWith('wobble')), 'something nods on those from the shed, and nothing on those in the garage').toBe(id in TWIN);
    const { wheelbase, track, radius } = CAR_SPEC[id]; for (const [name, x, z] of [['wheel_FL', -1, -1], ['wheel_FR', 1, -1], ['wheel_RL', -1, 1], ['wheel_RR', 1, 1]] as const) { const p = at(name); expect(p[0]).toBeCloseTo(x * track / 2, 3); expect(p[1]).toBeCloseTo(radius, 3); const six = id === 'millepiedi' || id === 'centopiedi'; if (!six || z < 0) expect(p[2]).toBeCloseTo(z * wheelbase / 2, 3); expect(at(name.replace('wheel', 'caliper'))).toEqual(p); }
    { const first = names.indexOf('wheel_FL'), row = ['FL', 'FR', 'RL', 'RR', ...(id === 'millepiedi' || id === 'centopiedi' ? ['ML', 'MR'] : [])].map(n => 'wheel_' + n); expect(names.slice(first, first + row.length)).toEqual(row); } // the blur of a turning wheel counts from the first
    const sorted = names.filter(n => !n.startsWith('wiper_') /* the Daft goes without from afar */).toSorted().join(); if (before) expect(sorted).toBe(before); else before = sorted;
  }
  expect(triangles(await read(id, 'car_proxy'))).toBeLessThanOrEqual(600);
  const json = JSON.parse(readFileSync(`assets/car/${id}/car.json`, 'utf8')) as { eye: number[]; exhaust: number[][] }; expect(json.eye).toEqual([...CAR_SPEC[id].eye]); expect(json.exhaust).toEqual(CAR_SPEC[id].pipes!.map(p => [...p]));
});

test('the pair of axles at the back has its middle where the game has its hind wheels, and both go with those', async () => {
  const nodes = await read('millepiedi'), z = (name: string) => nodes.find(n => n.name === name)!.translation[2]!, { wheelbase } = CAR_SPEC.millepiedi; expect(z('wheel_FL')).toBeCloseTo(-wheelbase / 2, 3); expect((z('wheel_ML') + z('wheel_RL')) / 2).toBeCloseTo(wheelbase / 2, 3); expect(z('axle_M')).toBeCloseTo(z('wheel_MR'), 3);
  const names = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR', 'wheel_ML', 'wheel_MR', 'caliper_ML', 'axle_R', 'axle_M'], parts = names.map((name, i) => ({ name, at: [i, 0, 0], turn: [0, 0, 0, 1], axis: [0, 0, 1] })), model = { id: 'millepiedi', parts, index: new Map(names.map((n, i) => [n, i])), needles: {}, hinges: new Map(), wipers: [], names } as any;
  const seen = new Map<string, { q: number[]; at: number[] }>(), was: number[] = [], rig = { blur: [0, 0, 0, 0], set: (all: typeof parts, _p: unknown, _q: unknown, local: (p: unknown) => { q: number[]; at: number[] }) => { for (const p of all) seen.set(p.name, local(p)); }, before(i: number) { was.push(i); }, send() {} };
  const car = Object.assign(Object.create(Car.prototype), { r: { motionBlur: 1 }, bodyLean: [0, 0, 0], wobble: [0, 0], loose: new Map(), wiping: [0, 0, 0] }), state = vehicleState(); state.wheels.forEach((w, k) => { w.travel = .02 * (k + 1); w.spin = k + 1; w.spinRate = 30; }); car.pose(rig, model, state.pos, state.quat, state.wheels, state, .016, false);
  for (const s of ['L', 'R']) { const last = seen.get('wheel_R' + s)!, mid = seen.get('wheel_M' + s)!; expect(mid.q).toEqual(last.q); expect(mid.at[1]).toBe(last.at[1]!); } expect(seen.get('caliper_ML')!.at[1]).toBeCloseTo(.06, 6); expect(seen.get('axle_M')!.q).toEqual(seen.get('axle_R')!.q); expect(seen.get('wheel_FL')!.at[1]).toBeCloseTo(.02, 6);
  expect(was.toSorted()).toEqual([0, 1, 2, 3, 4, 5]); // all six are blurred, and none leaves a trail
});
