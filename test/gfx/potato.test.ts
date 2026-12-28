import { expect, test } from 'bun:test';
import { Hit, type SimEvent, type Vec3 } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { add, length, quatAxis, rotate, sub } from '../../src/gfx/mat.ts';
import type { Moment } from '../../src/gfx/shed/index.ts';
import { act } from '../../src/gfx/shed/potato.ts';
import { AGAIN, BULB, KERNELS, STANDARD } from '../../src/shared/potato.ts';

function sofa() {
  const a = act(), car = vehicleState(), events: SimEvent[] = [];
  car.shed = [1, 0, 0, 0];
  const m: Moment = { car, events, push: [0, 0, 0], time: 0, dt: 1 / 60, inside: false, parked: false };
  const part = (name: string, at: Vec3 = [0, 0, 0]) => a.pose(name, [0, 0, 0, 1], at);
  const world = (name: string) => add(car.pos, rotate(car.quat, part(name)!.at));
  function show(n = 1) {
    for (let i = 0; i < n; i++) { m.time += m.dt; a.update(m); events.length = 0; }
  }
  return { a, car, m, events, part, world, show };
}

test('the bulb follows the shade, the driver sees both gloves, and everybody gets out in the garage', () => {
  const { a, car, m, part, show } = sofa();
  m.inside = true; m.push = [4, 8, -5]; show(14);
  expect(part('crew_cook_head')).toBeNull(); expect(part('crew_guest_head')).toBeTruthy();
  expect(part('crew_cook_sleeve_L')).toBeTruthy(); expect(part('crew_cook_sleeve_R')).toBeTruthy();
  const bulb = add(STANDARD, rotate(part('standard', STANDARD)!.q, sub(BULB, STANDARD)));
  expect(length(sub(bulb, BULB))).toBeGreaterThan(.04);
  expect(length(sub(a.headlamp!.at, bulb))).toBeLessThan(.00001);
  car.airTime = .45; car.shed = [.25, -.05, 1, .06]; show();
  expect(part('pillow')!.at[1]).toBeGreaterThan(1.3);
  expect(part('left')!.at[1]).toBeGreaterThan(part('right')!.at[1]);
  expect(part('claws')).not.toBeNull();
  m.parked = true; m.inside = false; show();
  for (const name of ['crew_cook_head', 'crew_guest_head', 'bucket', 'book', 'claws', 'spill', 'pop0']) expect(part(name)).toBeNull();
  expect(a.headlamp!.at).toEqual(BULB);
});

test('a landing leaves the springs inside, a proper knock lets one out with a cloud of down', () => {
  const { a, part, show, events } = sofa();
  const hit = (kind: -1 | typeof Hit.Tree) => events.push({ type: 'impact', kind, speed: 13, pos: [0, 0, 0], normal: [1, 0, 0] });
  hit(-1); show(); expect(part('spring')).toBeNull();
  hit(Hit.Tree); show(13);
  for (const name of ['spring', 'fluff1', 'spill']) expect(part(name)).toBeTruthy();
  show(72); expect(part('fluff1')).toBeNull(); expect(part('spill')).toBeNull(); expect(part('spring')).toBeTruthy();
  a.reset!(); show(); expect(part('spring')).toBeNull();
});

test('the popcorn comes to rest on the road and stays there as the sofa turns or the film winds back', () => {
  const { a, car, m, events, part, show, world } = sofa();
  const height = (x: number, z: number) => 2 + x * .1 - z * .08;
  m.ground = { height, sample: () => { throw Error('height only'); } };
  car.pos[1] = 2; car.vel = [0, 5.9, -14]; car.shed![0] = 0;
  const start = structuredClone(car);
  events.push({ type: 'trick', what: 'bounce', size: 1, pos: [...car.pos] }); show();
  car.shed![0] = .15; show(18); expect(world('pop1')[1]).toBeGreaterThan(4);
  car.shed![0] = 1; show(165);
  const down = Array.from({ length: KERNELS / 2 }, (_, i) => world('pop' + i));
  for (const [x, y, z] of down) {
    expect(z).toBeLessThan(-4);
    expect(y - height(x, z)).toBeWithin(.01, .04);
  }
  car.quat = quatAxis([0, 1, 0], 1.17); car.pos = [3, 6, -21]; show();
  const still = () => down.forEach((p, i) => expect(length(sub(p, world('pop' + i)))).toBeLessThan(.00001));
  still(); show(210); expect(part('pop1')).toBeNull();
  m.reel = { time: 4, duration: 8, sample(t, out) { Object.assign(out, start, { shed: [Math.min(1, (t - 1) / AGAIN), 0, 0, 0] }); } };
  show(); still(); m.reel.time = 2; car.shed![0] = .5; show();
  expect(world('pop1')[1]).toBeGreaterThan(3);
  a.reset!(); m.reel = null; car.shed![0] = 1; show(); expect(part('pop0')).toBeNull();
});
