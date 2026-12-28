/** The models of the trucks (art/trucks): what the game looks for in them, how large they may be. */
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CAR_SPEC, TRUCKS, type CarId } from '../../src/contracts.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';

const read = async (id: CarId, file = 'car') => parseGLB(await Bun.file(`assets/car/${id}/${file}.glb`).arrayBuffer()).filter(n => n.parts.length), triangles = (nodes: Node[]) => nodes.reduce((n, q) => n + q.parts.reduce((m, p) => m + p.index.length / 3, 0), 0);

for (const id of TRUCKS) test(`${CAR_SPEC[id].name}: doors, crew, wheels and everything that moves is there at every distance`, async () => {
  let before = ''; for (const [file, most] of [['car', 250000], ['car_lod1', 70000], ['car_lod2', 14100]] as const) {
    const nodes = await read(id, file), names = nodes.map(n => n.name), at = (name: string) => nodes.find(n => n.name === name)!.translation; expect(triangles(nodes), file).toBeLessThan(most); expect(names.length).toBeLessThanOrEqual(57); expect(new Set(names).size).toBe(names.length); expect(new Set(nodes.flatMap(n => n.parts.map(p => p.material))).size).toBeLessThanOrEqual(40);
    for (const name of ['body', 'underbody', 'interior', 'glass', 'lamps', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', 'flap_RL', 'flap_RR', 'axle_F', 'axle_R', 'crew_driver', 'crew_codriver', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed']) expect(names, `${file} ${name}`).toContain(name);
    expect(names.some(n => /^(wobble|lid|turbo|fan)/.test(n)), 'nothing nods on the trucks in the garage: those stand in the shed').toBe(false);
    const { wheelbase, track, radius } = CAR_SPEC[id]; for (const [name, x, z] of [['wheel_FL', -1, -1], ['wheel_FR', 1, -1], ['wheel_RL', -1, 1], ['wheel_RR', 1, 1]] as const) { const p = at(name); expect(p[0]).toBeCloseTo(x * track / 2, 3); expect(p[1]).toBeCloseTo(radius, 3); expect(p[2]).toBeCloseTo(z * wheelbase / 2, 3); expect(at(name.replace('wheel', 'caliper'))).toEqual(p); }
    { const first = names.indexOf('wheel_FL'), row = ['FL', 'FR', 'RL', 'RR'].map(n => 'wheel_' + n); expect(names.slice(first, first + row.length)).toEqual(row); } // the blur of a turning wheel counts from the first
    const sorted = names.filter(n => !n.startsWith('wiper_') /* the Daft goes without from afar */).toSorted().join(); if (before) expect(sorted).toBe(before); else before = sorted;
  }
  expect(triangles(await read(id, 'car_proxy'))).toBeLessThanOrEqual(600);
  const json = JSON.parse(readFileSync(`assets/car/${id}/car.json`, 'utf8')) as { eye: number[]; exhaust: number[][] }; expect(json.eye).toEqual([...CAR_SPEC[id].eye]); expect(json.exhaust).toEqual(CAR_SPEC[id].pipes!.map(p => [...p]));
});
