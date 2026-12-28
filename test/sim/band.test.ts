import { expect, test } from 'bun:test';
import { Surface } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { dt, fixture, gas } from './fixture';

/** Open country: the help goes by where the car is really going, not by what the track beside it does (src/sim/band.ts) */
const FAST = 42.5, BAND = 88; // 95 mph
/** a track that swings to one side and back, 77 metres, while somebody drives straight on; without `swing` it is straight */
const desert = (swing: number, wide = true) => {
  const L = 640, f = fixture(Surface.FirmSand, () => 0, s => s < 0 ? 0 : swing * 2*Math.PI/L * Math.cos(2*Math.PI*s/L), 2400);
  if (wide) f.stage.road.wide = [new Float32Array(f.stage.road.count).fill(BAND), new Float32Array(f.stage.road.count).fill(BAND)]; return f;
};
type Level = keyof typeof LEVELS;
const ride = (f: ReturnType<typeof desert>, level: Level, seconds: number, d = 0) => {
  const v = f.vehicle(), c = v.state; v.setAids(LEVELS[level]); v.place(0, d, true, FAST);
  const out = { slowest: Infinity, brake: 0, d: [] as number[], speed: 0 }; v.setAutoGears(true);
  for (let t = 0; t < seconds; t += dt) { v.step(dt, gas(), []); const speed = Math.hypot(c.vel[0], c.vel[2]); out.slowest = Math.min(out.slowest, speed); out.brake = Math.max(out.brake, c.brake); out.d.push(c.d); out.speed = speed; } return out;
};

test('straight across beside the bends of the track at 95 mph nobody is slowed, with medium and strong help either', () => {
  for (const level of ['medium','strong'] as const) {
    const across = ride(desert(-.38),level,14), free = ride(desert(0),level,14);
    expect(Math.max(...across.d.map(Math.abs))).toBeGreaterThan(60); expect(Math.max(...across.d.map(Math.abs))).toBeLessThan(BAND);
    expect(across.brake).toBe(0); expect(across.speed).toBeCloseTo(free.speed,1); expect(across.slowest).toBeCloseTo(free.slowest,1);
  }
  expect(ride(desert(-.38,false),'strong',5).speed).toBeLessThan(ride(desert(0,false),'strong',5).speed-1); // a road without a band is a road: there the bend counts, wherever the car is
}, 30000);
test('whoever is on the way out of the band is slowed in time, and the sharper the angle the sooner', () => {
  for (const level of ['medium','strong'] as const) for (const side of [1,-1]) {
    const at = (angle: number, seconds: number) => ride(turned(angle*side),level,seconds);
    expect(at(.45,1).brake).toBe(0); const out = at(.75,2.6); expect(out.brake).toBeGreaterThan(.1); expect(out.speed).toBeLessThan(FAST-8);
    expect(at(.12,6).brake).toBe(0); // nearly along the track: there is time enough
  }
  function turned(angle: number) { const f = desert(0), { vehicle } = f; return { ...f, vehicle: ((...a: Parameters<typeof vehicle>) => { const v = vehicle(...a), put = v.place; v.place = (s, d, again, fast) => { f.stage.road.psi.fill(angle); put(s,d,again,fast); f.stage.road.psi.fill(0); }; return v; }) as typeof vehicle }; }
}, 30000);
test('nobody is pulled back to the track while there is room, but for those whose car follows it by itself', () => {
  const extra = ride(desert(0),'extra',4,40), medium = ride(desert(0),'medium',4,40), full = ride(desert(0),'full',6,40);
  expect(Math.abs(extra.d.at(-1)! - 40)).toBeLessThan(1.5); expect(Math.abs(medium.d.at(-1)! - 40)).toBeLessThan(1.5); expect(Math.abs(full.d.at(-1)!)).toBeLessThan(12);
  expect(Math.abs(ride(desert(0,false),'extra',4,40).d.at(-1)!)).toBeLessThan(38); // as it is on a road
}, 30000);
