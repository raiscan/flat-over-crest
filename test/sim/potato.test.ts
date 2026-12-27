import { expect, test } from 'bun:test';
import { Hit, Surface, type SimEvent } from '../../src/contracts';
import { dt, fixture, gas, run } from './fixture';

const press = { ...gas(), aero: true };
const hops = (news: SimEvent[]) => news.filter(e => e.type === 'trick' && e.what === 'bounce');

test('a tap clears the fence and bale, a second tap lifts the slippers and carries them further', () => {
  const f = fixture(Surface.Tarmac);
  f.stage.colliders.segments = new Float32Array([-3, -12, 3, -12, .1, 1.25, Hit.Fence]);
  f.stage.colliders.circles = new Float32Array([0, -16, .6, 1.35, Hit.Bale]);
  function jump(taps: number) {
    const v = f.vehicle('potato'), news: SimEvent[] = [], c = v.state;
    v.place(0, 0, true, 20);
    let high = 0, feet = 0, squash = 0;
    for (let i = 0; i < 120; i++) {
      v.step(dt, taps && (i === 0 || taps === 2 && i === 23) ? press : gas(), news);
      high = Math.max(high, c.pos[1]); feet = Math.max(feet, c.shed![2]);
      if (c.s > 20) squash = Math.min(squash, c.shed![1]);
    }
    expect(hops(news)).toHaveLength(taps ? 1 : 0);
    expect(news.filter(e => e.type === 'impact' && e.kind !== -1)).toHaveLength(taps ? 0 : 2);
    if (taps) { expect(high).toBeGreaterThan(1.5); expect(squash).toBeLessThan(-.04); }
    expect(feet).toBe(taps === 2 ? 1 : 0);
    return news.find(e => e.type === 'land') ? high : 0;
  }
  jump(0); const single = jump(1);
  expect(single).toBeGreaterThan(1.5); expect(jump(2)).toBeGreaterThan(single + .1);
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

test('the gap between first and second is wide enough to keep pulling on the flat', () => {
  for (const surface of [Surface.Tarmac, Surface.Gravel, Surface.Snow]) {
    const v = fixture(surface).vehicle('potato'), news: SimEvent[] = [];
    run(v, 102, gas(0)); run(v, 540, gas(), news);
    expect(v.state.speed).toBeGreaterThan(24);
    expect(news.filter(e => e.type === 'shift' && e.to < e.from)).toHaveLength(0);
  }
});

test('the cushions float at the surface until the tow back to shore', () => {
  const v = fixture(Surface.DeepWater).vehicle('potato');
  run(v, 92, gas(0));
  expect(v.state.pos[1]).toBeLessThan(-.3);
  expect(v.state.pos[1]).toBeGreaterThan(-.5);
});
