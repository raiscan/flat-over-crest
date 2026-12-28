import { expect, test } from 'bun:test';
import { CAR_SPEC, Hit, Surface, type SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { dt, fixture, gas, run } from './fixture';

const press = { ...gas(), aero: true };
const hops = (news: SimEvent[]) => news.filter(e => e.type === 'trick' && e.what === 'bounce');

test('a tap clears the fence and bale, a second tap lifts the slippers and carries them further', () => {
  const f = fixture(Surface.Tarmac);
  f.stage.colliders.segments = new Float32Array([-3, -12, 3, -12, .1, 1.25, Hit.Fence]);
  f.stage.colliders.circles = new Float32Array([0, -16, .6, 1.35, Hit.Bale]);
  function jump(taps: number, second = 23) {
    const v = f.vehicle('potato'), news: SimEvent[] = [], c = v.state;
    v.place(0, 0, true, 20);
    let high = 0, feet = 0, squash = 0, landed = 0;
    for (let i = 0; i < 120; i++) {
      const air = c.airTime;
      v.step(dt, taps && (i === 0 || taps === 2 && i === second) ? press : gas(), news);
      if (air && !c.airTime) landed = c.s;
      high = Math.max(high, c.pos[1]); feet = Math.max(feet, c.shed![2]);
      if (c.s > 20) squash = Math.min(squash, c.shed![1]);
    }
    expect(hops(news)).toHaveLength(taps ? 1 : 0);
    expect(news.filter(e => e.type === 'trick' && e.what === 'bravo')).toHaveLength(taps ? 2 : 0);
    expect(news.filter(e => e.type === 'impact' && e.kind !== -1)).toHaveLength(taps ? 0 : 2);
    if (taps) { expect(high).toBeGreaterThan(1.5); expect(squash).toBeLessThan(-.04); }
    expect(feet).toBe(taps === 2 ? 1 : 0);
    return landed;
  }
  jump(0); const single = jump(1);
  expect(single).toBeGreaterThan(20); expect(jump(2)).toBeGreaterThan(single + 3);
  expect(jump(2, 5)).toBeGreaterThan(single + 3); // double-tapped before the springs let go
});

test('a bale already knocked over and a post beside the jump earn no cheers', () => {
  const f = fixture(Surface.Tarmac);
  f.stage.colliders.circles = new Float32Array([0, -12, .6, 1.35, Hit.Bale, 2, -12, .12, 1, Hit.Post]);
  const v = f.vehicle('potato'), news: SimEvent[] = [];
  v.place(0, 0, true, 20); run(v, 60, gas(), news);
  expect(news.filter(e => e.type === 'impact' && e.kind === Hit.Bale)).toHaveLength(1);
  v.place(0, 0, false, 20); run(v, 1, press, news); run(v, 120, gas(), news);
  expect(hops(news)).toHaveLength(1);
  expect(news.some(e => e.type === 'trick' && e.what === 'bravo')).toBe(false);
});

test('a held button bounces repeatedly, a tap at the start waits for the flag, a rescue forgets it', () => {
  const v = fixture().vehicle('potato'), news: SimEvent[] = [];
  v.setHeld(true); run(v, 8, press, news); run(v, 90, gas(), news);
  expect(hops(news)).toHaveLength(0); expect(v.state.pos[1]).toBe(0);
  v.setHeld(false); run(v, 22, gas(), news); expect(hops(news)).toHaveLength(1);
  run(v, 269, press, news); expect(hops(news)).toHaveLength(3);
  v.place(0); expect(v.state.shed).toEqual([1, 0, 0, 0]);
  run(v, 180, gas(), news); expect(hops(news)).toHaveLength(3);
});

test('jump help steers towards the landing, while the unassisted sofa keeps its takeoff line', () => {
  const f = fixture(Surface.Tarmac);
  for (const help of [LEVELS.off, LEVELS.strong, LEVELS.full]) for (const side of [-1, 1]) {
    const v = f.vehicle('potato');
    v.setAids(help); v.place(0, 0, true, 18);
    run(v, 1, press); run(v, 19, gas()); run(v, 36, gas(1, side));
    expect(v.state.airTime).toBeGreaterThan(.6);
    if (help.jumps) expect(v.state.d * side).toBeGreaterThan(.6);
    else expect(Math.abs(v.state.d)).toBeLessThan(.02);
  }
});

test('the gap between first and second is wide enough to keep pulling on the flat', () => {
  for (const surface of [Surface.Tarmac, Surface.Gravel, Surface.Snow]) {
    const v = fixture(surface).vehicle('potato'), news: SimEvent[] = [];
    run(v, 102, gas(0)); run(v, 540, gas(), news);
    expect(v.state.speed).toBeGreaterThan(24);
    expect(news.filter(e => e.type === 'shift' && e.to < e.from)).toHaveLength(0);
  }
});

test('a heavy nudge on either side spins the sofa once and leaves it driving up the road', () => {
  const f = fixture(Surface.Tarmac);
  for (const side of [-1, 1]) {
    const v = f.vehicle('potato'), tank = f.vehicle('fishtank'), c = v.state;
    v.place(0, 0, true, 5); tank.place(0, side * ((CAR_SPEC.potato.size[0] + CAR_SPEC.fishtank.size[2]) * .5 - .012));
    tank.state.quat = [0, side * Math.SQRT1_2, 0, Math.SQRT1_2]; tank.state.vel[0] = -18 * side;
    v.meet(tank.state, 'fishtank', 0, 0, tank.mass); run(v, 1, gas()); v.meet(null);
    let turn = 0, air = 0;
    for (let i = 1; i < 90; i++) { run(v, 1, gas()); turn += c.angVel[1] * dt; air = Math.max(air, c.airTime); }
    expect(air).toBeGreaterThan(.3); expect(c.airTime).toBe(0);
    expect(Math.abs(turn)).toBeCloseTo(2 * Math.PI, 0);
    expect(c.d * -side).toBeGreaterThan(5);
    expect(c.upsideDown).toBe(false); expect(c.speed).toBeGreaterThan(3);
    expect(Math.abs(c.angVel[1])).toBeLessThan(.3); expect(c.vel[2]).toBeLessThan(-3);
  }
});

test('the cushions float at the surface until the tow back to shore', () => {
  const v = fixture(Surface.DeepWater).vehicle('potato');
  run(v, 92, gas(0));
  expect(v.state.pos[1]).toBeLessThan(-.3);
  expect(v.state.pos[1]).toBeGreaterThan(-.5);
});
