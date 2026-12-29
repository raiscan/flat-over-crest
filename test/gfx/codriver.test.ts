/** Who sits beside the driver, and where: in the files of every car and every level of detail, and in the picture. What comes out of the shed brings its own people along (crew.test.ts). */
import { describe, expect, test } from 'bun:test';
import { ALL_CARS, CAR_SPEC, type CarId } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import { Car } from '../../src/gfx/car.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { special } from '../../src/shared/shed.ts';

const WITH_SEATS = ALL_CARS.filter(id => !special(id)), LEVELS = ['car', 'car_lod1', 'car_lod2'] as const, files = new Map<string, Promise<Node[]>>();
const nodesOf = (id: CarId, level: typeof LEVELS[number] = 'car') => {
  if (id === 'moonster') return Promise.resolve(assemble(id, LEVELS.indexOf(level)).nodes);
  const f = `assets/car/${CAR_SPEC[id].like ?? id}/${level}.glb`; if (!files.has(f)) files.set(f, Bun.file(f).arrayBuffer().then(b => parseGLB(b).map(n => ({ ...n, name: n.name.replace(/\.\d+$/, '') })))); return files.get(f)!; };
const get = (nodes: Node[], name: string) => nodes.find(n => n.name === name && n.parts.length);
/** where a part of somebody is, in the car: the middle of the box round it. x right, y up, z back */
function box(n: Node, material?: string) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of n.parts) if (!material || p.material === material) for (let i = 0; i < p.position.length; i++) { const v = p.position[i]! + n.translation[i % 3]!; lo[i % 3] = Math.min(lo[i % 3]!, v); hi[i % 3] = Math.max(hi[i % 3]!, v); } return { lo, hi, mid: lo.map((v, i) => (v + hi[i]!) / 2) }; }
const SIDE = ['biscuit', 'flatpack', 'turnip', 'ladybird', 'cabbage', 'moonster'] as const;

describe('the seat beside the driver', () => {
  test('every car carries somebody who calls the corners, but for the two that have them on the radio', async () => {
    for (const id of WITH_SEATS) for (const level of LEVELS) expect([id, level, !!get(await nodesOf(id, level), 'crew_codriver')]).toEqual([id, level, !CAR_SPEC[id].radio]);
  });
  test('only a seat that can be taken out is a part of its own, and no car has more parts than there is room for', async () => {
    for (const id of WITH_SEATS) { const nodes = await nodesOf(id); expect([id, !!get(nodes, 'seat_codriver')]).toEqual([id, id === 'gale' || (SIDE as readonly string[]).includes(id)]); expect(nodes.filter(n => n.parts.length).length).toBeLessThanOrEqual(id === 'moonster' ? 128 : 57); }
  });
  test('in the rallycross cars they sit beside each other', async () => {
    for (const id of SIDE) for (const level of LEVELS) { const nodes = await nodesOf(id, level), one = box(get(nodes, 'crew_driver')!, 'helmet').mid, two = box(get(nodes, 'crew_codriver')!, 'helmet').mid, seat = box(get(nodes, 'seat_codriver')!).mid; expect(two[0]!).toBeCloseTo(-one[0]!, 1); expect(two[1]!).toBeCloseTo(one[1]!, 1); expect(two[2]!).toBeCloseTo(one[2]!, 1); expect(seat[0]!).toBeCloseTo(two[0]!, 1); }
  });
  test('in the Gale the second one sits on the right, behind the shoulder of the first and under the same roof', async () => {
    const nodes = await nodesOf('gale'), one = box(get(nodes, 'crew_driver')!, 'helmet'), two = box(get(nodes, 'crew_codriver')!, 'helmet'); expect(two.lo[0]!).toBeGreaterThan(one.hi[0]!); expect(two.mid[2]! - one.mid[2]!).toBeWithin(0.25, 0.6); expect(two.hi[1]!).toBeLessThan(one.hi[1]!);
  });
  test('on the Cricket somebody sits outside at the back and looks where they have come from, above the wheels and behind the hoop', async () => {
    const nodes = await nodesOf('cricket'), crew = get(nodes, 'crew_codriver')!, head = get(nodes, 'wobble_codriver')!, helmet = box(head, 'helmet'), visor = box(head, 'visor'), driver = get(nodes, 'crew_driver')!; expect(visor.mid[2]!).toBeGreaterThan(helmet.mid[2]!); expect(box(driver, 'visor').mid[2]!).toBeLessThan(box(driver, 'helmet').mid[2]!);
    expect(helmet.lo[2]!).toBeGreaterThan(0.36); expect(box(crew).lo[1]!).toBeGreaterThan(0.3); expect(box(crew).hi[2]!).toBeLessThan(1.45);
  });
});

test('in rallycross the driver is alone: nobody beside them and no seat, in our car, on the ghost and in the garage; everything else stays', () => {
  const names = ['body', 'interior', 'crew_driver', 'seat_codriver', 'crew_codriver', 'wobble_codriver', 'wobble_aerial'], parts = names.map((name, i) => ({ name, at: [i, 0, 0], turn: [0, 0, 0, 1], axis: [0, 0, 1] })), model = { id: 'turnip', parts, index: new Map(), needles: {}, hinges: new Map(), wipers: [], names } as any;
  const shown = (set: object, ghost = false) => { let seen: string[] = []; const rig = { blur: [0, 0, 0, 0], set: (all: typeof parts, _p: unknown, _q: unknown, local: (p: unknown) => unknown) => { seen = all.filter(p => local(p)).map(p => p.name); }, before() {}, send() {} }, car = Object.assign(Object.create(Car.prototype), { r: { motionBlur: 0 }, bodyLean: [0, 0, 0], wobble: [0, 0], loose: new Map(), wiping: [0, 0, 0], ...set }), state = vehicleState(); car.pose(rig, model, state.pos, state.quat, state.wheels, ghost ? null : state, 0.016, ghost); return seen; };
  expect(shown({})).toEqual(names); expect(shown({}, true)).toEqual(names); expect(shown({ alone: true })).toEqual(['body', 'interior', 'crew_driver', 'wobble_aerial']); expect(shown({ alone: true }, true)).toEqual(['body', 'interior', 'crew_driver', 'wobble_aerial']);
  expect(shown({ parked: true })).toEqual(['body', 'interior', 'seat_codriver', 'wobble_aerial']); expect(shown({ parked: true, alone: true })).toEqual(['body', 'interior', 'wobble_aerial']); expect(shown({ inside: true })).not.toContain('crew_driver'); expect(shown({ inside: true })).toContain('crew_codriver');
});
