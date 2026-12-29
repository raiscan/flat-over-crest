import { beforeAll, expect, test } from 'bun:test';
import type { Controls, Ground, StageData, VehicleState } from '../../src/contracts.ts';
import { Crossing } from '../../src/game/crossing.ts';
import { Field, GRID } from '../../src/game/field.ts';
import { NEWS } from '../../src/game/foe.ts';
import { fork, Laps } from '../../src/game/laps.ts';
import { Rescue } from '../../src/game/rescue.ts';
import { FOES } from '../../src/shared/foes.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createBot, createVehicle, homeward } from '../../src/sim/index.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';

const STEP = 1 / 120, still: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, go: Controls = { ...still, throttle: 1 };
let stage: StageData, ground: Ground; beforeAll(async () => { stage = await generateStage(stageById('kettle-1')!); ground = createGround(stage); }, 60000);
/** a car that stands on the longer way, `s` metres along the lap: only on it does it know that it is there */
const onLane = (s: number, id: 'vesper' | 'pip' = 'vesper') => { const v = createVehicle(stage, ground, id); v.state.joker = true; v.place(s, 0); return v; };
const off = (v: VehicleState, road: StageData['road'], s: number) => Math.hypot(v.pos[0] - road.x[Math.round(s - road.s0)]!, v.pos[2] - road.z[Math.round(s - road.s0)]!);

test('the longer way crosses the road at a real angle and as high as it, with a view of forty metres', () => {
  const { crossing: x, road, joker, colliders: { circles, segments } } = stage, a = Math.round(x!.road - road.s0), b = Math.round(x!.lane - road.s0), turn = Math.abs(road.psi[a]! - joker!.psi[b]!) * 57.3; expect(turn).toBeGreaterThan(45); expect(turn).toBeLessThan(135);
  expect(Math.hypot(road.x[a]! - joker!.x[b]!, road.z[a]! - joker!.z[b]!)).toBeLessThan(1.5); expect(Math.abs(road.y[a]! - joker!.y[b]!)).toBeLessThan(0.1);
  for (let q = -9; q <= 9; q += 0.5) { const psi = joker!.psi[b]!, x0 = x!.x - Math.sin(psi) * q, z0 = x!.z - Math.cos(psi) * q, x1 = x0 - Math.sin(psi) * 0.5, z1 = z0 - Math.cos(psi) * 0.5; expect(Math.abs(ground.height(x1, z1) - ground.height(x0, z0))).toBeLessThan(0.07); } // no step where one drives onto the road and off it
  const eye = (r: StageData['road'], s: number) => { const i = Math.round(s - r.s0); return [r.x[i]!, r.y[i]! + 1.1, r.z[i]!] as const; };
  for (const m of [38, 28, 18, 9]) for (const l of [30, 20, 10]) { const [ax, ay, az] = eye(road, x!.road - m), [bx, by, bz] = eye(joker!, x!.lane - l);
    for (let t = 0.05; t < 0.96; t += 0.05) { const px = ax + (bx - ax) * t, pz = az + (bz - az) * t, py = ay + (by - ay) * t; expect(ground.height(px, pz)).toBeLessThan(py); for (let i = 0; i < circles.length; i += 5) if (circles[i + 3]! > py) expect(Math.hypot(circles[i]! - px, circles[i + 1]! - pz)).toBeGreaterThan(circles[i + 2]!); for (let i = 0; i < segments.length; i += 7) if (segments[i + 5]! > py) expect(Math.min(Math.hypot(segments[i]! - px, segments[i + 1]! - pz), Math.hypot(segments[i + 2]! - px, segments[i + 3]! - pz))).toBeGreaterThan(0.8); } }
  const f = fork(stage)!; expect(f.side).toBe(-1); expect(f.from).toBeLessThan(x!.lane - 60); expect(f.to).toBeGreaterThan(x!.road + 60);
});

test('whoever comes over it stays on their own road, for the laps, the joker, the ground and the help that puts them back', () => {
  for (const id of ['vesper', 'pip'] as const) for (const long of [false, true]) for (const aside of [-1.8, 0, 1.8]) {
    const v = createVehicle(stage, ground, id), c = v.state, bot = createBot({ ...stage, road: long ? stage.joker! : stage.road }, 0.9, id), x = stage.crossing!, rules = new Laps(stage), jokers: number[] = []; v.setAutoGears(true); v.place(200, 0); let t = 0, was = c.s, back = 0, leap = 0, over = false, tar = false, seen: boolean[] = [];
    while (c.s < 560 && t < 60) {
      const d = c.d; c.d = d - aside * (Math.hypot(c.pos[0] - x.x, c.pos[2] - x.z) < 45 ? 1 : 0); const k = { ...bot.control(c, 1 / 240) }; c.d = d; v.step(1 / 240, k, []); t += 1 / 240; back = Math.max(back, was - c.s); leap = Math.max(leap, c.s - was); was = c.s; if (rules.step(c) === 'joker') jokers.push(c.s);
      const near = Math.hypot(c.pos[0] - x.x, c.pos[2] - x.z); if (near < 24) { over = true; seen.push(!!c.joker); expect(Math.abs(c.d)).toBeLessThan(4); expect(off(c, long ? stage.joker! : stage.road, c.s)).toBeLessThan(4.5); } if (near < 3) tar ||= c.wheels.some(w => w.surface === stage.road.surface[Math.round(x.road - stage.road.s0)]);
    }
    expect(t).toBeLessThan(60); expect(over).toBe(true); expect(tar).toBe(true); expect(new Set(seen)).toEqual(new Set([long])); expect(back).toBeLessThan(2); expect(leap).toBeLessThan(3); expect(jokers).toHaveLength(long ? 1 : 0);
  }
}, 60000);

test('a car that stands still on the crossing belongs to the road it came on, turns there, and is put back there', () => {
  const x = stage.crossing!;
  for (const long of [false, true]) {
    const v = long ? onLane(x.lane) : createVehicle(stage, ground, 'vesper'), c = v.state; if (!long) v.place(x.road, 0); v.setAutoGears(true); for (let i = 0; i < 240; i++) v.step(STEP, { ...still, handbrake: 1 }, []); expect(!!c.joker).toBe(long); expect(Math.abs(c.s - (long ? x.lane : x.road))).toBeLessThan(1.5); expect(c.speed).toBeLessThan(0.3);
    const s0 = c.s; for (let i = 0; i < 150; i++) v.step(STEP, { ...go, steer: 1, throttle: 0.7 }, []); if (Math.hypot(c.pos[0] - x.x, c.pos[2] - x.z) < 24) expect(!!c.joker).toBe(long); expect(Math.abs(c.s - s0)).toBeLessThan(26);
    v.place(c.s, 0); expect(Math.abs(c.d)).toBeLessThan(0.3); expect(off(c, long ? stage.joker! : stage.road, c.s)).toBeLessThan(1); const rescue = new Rescue(); for (let i = 0; i < 60; i++) expect(rescue.step(c, still, long ? stage.joker! : stage.road, ground, STEP)).toBe('no');
  }
  // whoever drives off along the other road has changed to it, once they are well away from here
  const v = onLane(x.lane), c = v.state, at = Math.round(x.road - stage.road.s0); v.setAutoGears(true); let t = 0, far = 0;
  while (far < 60 && t < 25) { far = Math.hypot(c.pos[0] - x.x, c.pos[2] - x.z); const i = at + Math.round(far) + 14, [q0, q1, q2, q3] = c.quat, psi = Math.atan2(2 * (q3 * q1 + q0 * q2), 1 - 2 * (q0 * q0 + q1 * q1)), want = Math.atan2(-(stage.road.x[i]! - c.pos[0]), -(stage.road.z[i]! - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)); v.step(STEP, { ...still, steer: Math.max(-1, Math.min(1, -err * 2)), throttle: c.speed < 6 ? 0.6 : 0 }, []); t += STEP; }
  expect(off(c, stage.road, x.road + far)).toBeLessThan(6); expect(!!c.joker).toBe(false); expect(Math.abs(c.d)).toBeLessThan(6); expect(Math.abs(c.s - x.road - far)).toBeLessThan(8);
});

test('whoever comes from the longer way lets the others over first, but does not wait for ever', () => {
  const x = stage.crossing!, me = onLane(x.lane - 30).state, other = createVehicle(stage, ground, 'vesper'), o = other.state, over = new Crossing(stage); me.speed = 14; other.place(x.road - 40, 0); o.speed = 20; expect(over.limit(STEP, me, [o])).toBeLessThan(14); // both would be there at the same moment
  o.speed = 0; expect(over.limit(STEP, me, [o])).toBe(Infinity); other.place(x.road + 12, 0); o.speed = 20; expect(over.limit(STEP, me, [o])).toBe(Infinity); // somebody parks, somebody has gone
  other.place(x.road - 38, 0); o.speed = 20; o.s += 2 * stage.road.lap!; expect(over.limit(STEP, me, [o])).toBeLessThan(14); expect(new Crossing(stage).limit(STEP, o, [me])).toBe(Infinity); // in another lap it is the same place; and whoever is on the road looks at nobody
  let t = 0; while (over.limit(STEP, me, [o]) < 14 && t < 10) t += STEP; expect(t).toBeGreaterThan(1); expect(t).toBeLessThan(2.1);
});

/** a whole race of five; the player is a driver of some skill, or a child who only holds "go" while the car does the rest */
function race(skill: number | 'child') {
  const field = new Field(FOES.slice(1, 5), stage, ground, { pace: skill === 'child' ? 0.66 : skill, wait: 0.6, spurt: 0.93, back: 0, grip: 1 }), me = createVehicle(stage, ground, 'vesper'), c = me.state, bot = createBot(stage, 0.92), aside = createBot({ ...stage, road: stage.joker! }, 0.92), rules = new Laps(stage), { from, to } = fork(stage)!, L = stage.road.lap!, child = skill === 'child', x = stage.crossing!; let held = 0, bumps = 0;
  me.setAutoGears(true); if (child) me.setAids(LEVELS.full); me.place(...(GRID[4] as [number, number])); field.go(); let t = 0, home = 0, stuck = 0, wide = 0, hush = 0;
  while (t < 500 && (!home || field.drivers.some(f => f.time === null))) {
    field.drivers.forEach((f, i) => me.meet(f.car, f.who.car, NEWS, i)); field.step(STEP, c, 'vesper'); const q = c.s % L, long = rules.lap === 2 && q > from - 45 && q < to + 8 || !!c.joker; let k: Controls = home ? still : child ? go : (long ? aside : bot).control(c, STEP, skill as number); if (c.joker) { const eased = field.care(STEP, c, k); if (eased.throttle < k.throttle) held += STEP; k = eased; }
    if (child) me.turnOff(rules.due(c)); const events: any[] = []; me.step(STEP, k, events); t += STEP; hush -= STEP; if (hush <= 0 && events.some(e => e.type === 'impact' && e.car !== undefined && Math.hypot(e.pos[0] - x.x, e.pos[2] - x.z) < 14)) { bumps++; hush = 2; } rules.step(c); if (!home && c.s >= stage.road.length) home = t;
    for (const f of field.drivers) if (f.time === null) { wide = Math.max(wide, Math.abs(f.car.d)); if (t > 10 && f.car.speed < 1) stuck += STEP; }
  }
  return { field, home, rules, held, stuck, wide, bumps };
}

test('five cars get round with a crossing in the way: everybody takes the joker once and is home, and nobody waits there for long', () => {
  for (const skill of [0.6, 0.85, 'child'] as const) {
    const { field, home, rules, held, stuck, wide } = race(skill); expect(home).toBeGreaterThan(0); expect(rules.jokers).toBeGreaterThan(0); expect(held).toBeLessThan(8); expect(stuck).toBeLessThan(12); expect(wide).toBeLessThan(20);
    for (const f of field.drivers) { expect(f.time).not.toBeNull(); expect(f.laps.jokers).toBe(1); expect(Math.abs(f.time! - home)).toBeLessThan(30); }
  }
}, 120000);

test('the crossing guard pulls the lever and leaves both feet off the pedals', () => {
  const x = stage.crossing!, bike = createVehicle(stage, ground, 'secondwind'), me = bike.state;
  const field = new Field(FOES.slice(0, 1), stage, ground, { pace: .7, wait: .6, spurt: .9, back: 0, grip: 1 });
  const other = field.drivers[0]!.car;
  other.s = x.road - 15; other.speed = 10;
  me.joker = true; bike.setAids(LEVELS.full); bike.place(x.lane - 15, 0, true, 10);
  expect(homeward({ ...still, brake: 1, handbrake: .7 }, true)).toEqual({ ...still, handbrake: .7 });
  const hands = { ...go, aero: true };
  for (let i = 0; i < 30; i++) {
    const c = field.care(STEP, me, hands, true);
    expect(c.brake + c.throttle).toBe(0); expect(c.handbrake).toBeGreaterThan(.5);
    bike.step(STEP, c, []);
  }
  expect(me.speed).toBeLessThan(10); expect(me.shed).toEqual([0, 0, 0, 0]);
  other.s = x.road + 16;
  expect(field.care(STEP, me, go, true)).toEqual(go); expect(hands.throttle).toBe(1);
});
