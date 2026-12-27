import { expect, test } from 'bun:test';
import { Hit, Surface, type SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { createBot } from '../../src/sim';
import { fixture, dt, gas, run, winding } from './fixture';

const fly = { ...gas(), aero: true };
const tricks = (events: SimEvent[]) => events.flatMap(e => e.type === 'trick' ? [e.what] : []);

test('the board pushes back near 95 km/h, carves on its edge and balances uphill', () => {
  const v = fixture(Surface.Tarmac).vehicle('piggyback'), c = v.state;
  run(v, 24, gas()); expect(c.quat[0]).toBeLessThan(-.01);
  run(v, 650, gas()); expect(c.speed * 3.6).toBeWithin(93, 97); expect(c.quat[0]).toBeGreaterThan(.02);
  run(v, 70, gas(.4, -1)); expect(c.quat[2]).toBeGreaterThan(.17);
  const hill = fixture(Surface.Sand, s => .22 * s).vehicle('piggyback');
  run(hill, 240, gas()); expect(hill.state.s).toBeGreaterThan(9);
});

test('tap for a metre, hold to sail, release to land, only the next press flies again', () => {
  const take = (held: number) => {
    const v = fixture(Surface.Tarmac).vehicle('piggyback'), c = v.state, events: SimEvent[] = [];
    v.place(0, 0, true, 12);
    let air = 0, high = 0, distance = 0;
    for (let i = 0; i < 240; i++) {
      v.step(dt, i < held ? fly : gas(), events);
      if (c.airTime) distance = c.s;
      if (c.airTime > .81) expect(c.shed![2]).toBeGreaterThan(.28);
      air = Math.max(air, c.airTime); high = Math.max(high, c.pos[1]);
    }
    expect(tricks(events)).toEqual(['fly', 'grunt']); expect(c.shed).toEqual([1, 0, 0, 0]);
    run(v, 1, gas(), events); run(v, 2, fly, events);
    expect(tricks(events)).toEqual(['fly', 'grunt', 'fly']);
    return { air, high, distance };
  };
  const tap = take(1), short = take(46), hold = take(240);
  expect(tap.high).toBeWithin(.9, 1.2); expect(short.air).toBeGreaterThan(tap.air);
  expect(hold.air).toBeWithin(1.85, 2.4); expect(hold.air).toBeGreaterThan(short.air);
  expect(hold.distance).toBeGreaterThan(2 * tap.distance);
});

test('a crest carries the hop higher, a straight landing adds speed and only one in three grabs the visor', () => {
  const f = fixture(Surface.Tarmac, s => .17 * Math.min(s, 6)), v = f.vehicle('piggyback'), c = v.state;
  v.setAids(LEVELS.strong); v.place(0, 0, true, 16);
  const events: SimEvent[] = [], heights: number[] = [], hands: boolean[] = [];
  let high = 0;
  for (let i = 0; i < 890; i++) {
    const before = c.speed; events.length = 0;
    v.step(dt, { ...gas(.27), aero: i % 224 < 141 }, events);
    high = Math.max(high, c.pos[1] - f.ground.height(c.pos[0], c.pos[2]));
    if (events.some(e => e.type === 'trick' && e.what === 'grunt')) {
      heights.push(high); high = 0; hands.push(c.shed![3] < 0);
      expect(c.speed - before).toBeWithin(1.7, 3.4);
    }
  }
  expect(heights[0]).toBeWithin(5.7, 6.7); expect(heights[1]).toBeWithin(2.8, 3.3);
  expect(hands).toEqual([true, false, false, true]);
});

test('a press saved at the start is spent only once, even while the button stays down', () => {
  const v = fixture().vehicle('piggyback'), events: SimEvent[] = [];
  v.setHeld(true); run(v, 36, fly, events); expect(tricks(events)).toEqual([]);
  v.setHeld(false); run(v, 296, fly, events); expect(tricks(events)).toEqual(['fly', 'grunt']);
});

test('let go of every control on sand and strong braking help brings the board to rest', () => {
  for (const help of ['strong', 'full', 'off'] as const) {
    const v = fixture(Surface.Sand).vehicle('piggyback'), c = v.state;
    v.setAids(LEVELS[help]); v.place(0, 0, true, 17);
    run(v, 12, gas(0)); expect(c.brake).toBe(0);
    run(v, 288, gas(0)); expect(c.gear).toBeGreaterThan(0);
    if (help === 'off') expect(c.s).toBeGreaterThan(52);
    else { expect(c.s).toBeLessThan(27); expect(Math.abs(c.speed)).toBeLessThan(.5); }
    run(v, 60, gas()); expect(c.speed).toBeGreaterThan(4);
  }
});

test('the unattended board stays still for the nap on a sloping start line', () => {
  for (const slope of [-.08, .08]) {
    const v = fixture(Surface.Gravel, (s, d) => slope * s + .03 * d).vehicle('piggyback'), c = v.state;
    v.setAids(LEVELS.strong); run(v, 720, gas(0));
    expect(Math.hypot(c.s, c.d)).toBeLessThan(.25); expect(Math.abs(c.speed)).toBeLessThan(.05);
    run(v, 45, gas()); expect(c.speed).toBeGreaterThan(3);
  }
});

test('let go on a hill, on the way up, on the way down or already rolling back: strong help stops the board and keeps it there', () => {
  for (const slope of [-.15, .15]) for (const from of [8, -5]) {
    const v = fixture(Surface.Tarmac, s => slope * s).vehicle('piggyback'), c = v.state;
    v.setAids(LEVELS.strong); v.place(0, 0, true, from);
    run(v, 360, gas(0)); expect(Math.abs(c.s)).toBeLessThan(12); expect(Math.abs(c.speed)).toBeLessThan(.02);
    const at = c.s; run(v, 360, gas(0)); expect(Math.abs(c.s - at)).toBeLessThan(.05);
    run(v, 45, gas()); expect(c.speed).toBeGreaterThan(2);
  }
});

test('a sideways landing sends the pair running with help off, strong help catches it on the road', () => {
  for (const help of ['off', 'strong', 'full'] as const) {
    const v = fixture().vehicle('piggyback'), c = v.state, events: SimEvent[] = [];
    v.setAids(LEVELS[help]); v.place(0, 0, true, 17);
    v.step(dt, fly, events); run(v, 49, gas(.25), events);
    expect(c.airTime).toBeGreaterThan(.8);
    c.vel[0] = 7;
    run(v, 122, gas(.25), events);
    expect(tricks(events)).toEqual(help === 'off' ? ['fly', 'fall', 'mount'] : ['fly', 'grunt']);
    expect(Math.abs(c.d)).toBeLessThan(3.4); expect(c.speed).toBeGreaterThan(4);
  }
});

test('a hard knock sends both over the nose and puts them back on the road within a second and a half', () => {
  const f = fixture(Surface.Tarmac), events: SimEvent[] = [];
  f.stage.colliders.circles = Float32Array.of(2, -30, .6, 3, Hit.Tree);
  const v = f.vehicle('piggyback'), c = v.state; v.setAids(LEVELS.strong); v.place(0, 2, true, 22);
  for (let i = 0; i < 100 && !c.shed![1]; i++) v.step(dt, gas(), events);
  expect(tricks(events)).toEqual(['fall']); run(v, 25, gas(), events);
  expect(c.quat[0]).toBeLessThan(-.08);
  run(v, 64, gas(), events);
  expect(tricks(events)).toEqual(['fall', 'mount']); expect(c.shed![1]).toBe(1);
  expect(Math.abs(c.d)).toBeLessThan(.12); expect(c.speed).toBeGreaterThan(4);
});

test('the assisted glide turns far enough to land on either ten-metre hairpin', () => {
  for (const way of [-1, 1]) for (const help of ['strong', 'full'] as const) {
    const f = fixture(Surface.Tarmac, () => 0, s => s >= 0 && s <= 28 ? way * .10 : 0, 200);
    const v = f.vehicle('piggyback'), c = v.state, events: SimEvent[] = [];
    v.setAids(LEVELS[help]); v.place(0, 0, true, 11.2);
    let drift = 0;
    for (let i = 0; i < 141; i++) {
      v.step(dt, { ...gas(.35, -way), aero: i < 115 }, events);
      drift = Math.max(drift, Math.abs(c.d));
    }
    expect(tricks(events)).toEqual(['fly', 'grunt']);
    expect(c.s).toBeGreaterThan(24); expect(drift).toBeLessThan(2);
  }
});

test('a held flight follows a winding gravel road through the descent with strong help', () => {
  const f = fixture(Surface.Gravel, () => 0, winding, 900), v = f.vehicle('piggyback'), c = v.state;
  const pilot = createBot(f.stage, .78, 'piggyback'), events: SimEvent[] = [];
  v.setAids(LEVELS.strong);
  let drift = 0;
  for (let t = 0; t < 110 && c.s < 900; t += dt) {
    const hands = pilot.control(c, dt); hands.aero = t > 2 && t % 11 < 1.2;
    v.step(dt, hands, events); drift = Math.max(drift, Math.abs(c.d));
  }
  expect(c.s).toBeGreaterThanOrEqual(900); expect(drift).toBeLessThan(3);
  expect(tricks(events)).toContain('fly'); expect(tricks(events)).not.toContain('fall');
});
