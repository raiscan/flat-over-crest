import { expect, test } from 'bun:test';
import { Surface, type Vec3, type GroundHit, type SimEvent } from '../../src/contracts.ts';
import { ArenaRun } from '../../src/game/arena.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { neutral } from '../../src/game/input.ts';
import { STEP } from '../../src/game/rules.ts';
import { BANK, BULLRING, EAST, FIRST, LOW, outside, RAMPS, RISE, START, TREAD } from '../../src/shared/bullring.ts';
import { POINTS } from '../../src/shared/arena-set.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { MONSTERS } from '../../src/shared/monsters.ts';
import { arenaTuning, Bank } from '../../src/sim/arena.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import { bullring } from '../../src/stage/bullring.ts';
import { createGround, EVERY } from '../../src/stage/index.ts';

const stage = bullring(), ground = createGround(stage);

test('the ring has no stage, split or medal to win', () => {
  expect(EVERY.some(s => s.id === BULLRING.id)).toBeFalse();
  expect(stage.notes).toHaveLength(0); expect(stage.splits).toHaveLength(0);
  expect(stage.medals).toEqual({ bronze: 0, silver: 0, gold: 0 });
  const hit = {} as GroundHit;
  expect(ground.sample(-41, 14, hit).surface).toBe(Surface.Mud);
  expect(ground.sample(-START, 0, hit).surface).toBe(Surface.FirmSand);
  expect(ground.height(EAST + BANK, 0)).toBeGreaterThan(2.23);
  expect(ground.height(EAST + BANK + .25, 0)).toBeCloseTo(2.3);
  for (const r of RAMPS) expect(ground.height(r.x + r.fx * r.length, r.z + r.fz * r.length)).toBeCloseTo(r.height, 0);
});

test('the crowd fits the steps, leaves the arch clear and comes dressed differently in every block', () => {
  const audience = layOut(stage, ground).people;
  expect(audience.length).toBeGreaterThan(3000); expect(audience.filter(p => p.sat).length).toBeGreaterThan(500);
  expect(new Set(stage.props.map(p => p.seed)).size).toBe(stage.props.length);
  expect(audience.some(p => Math.abs(p.z) < 5 && p.x < -60 && p.y < 7)).toBeFalse();
  expect(audience.every(p => Math.abs((outside(p.x, p.z) - FIRST) / TREAD - (p.y - LOW) / RISE - .5) < .52)).toBeTrue();
});

test('a fast wheel in the wet ruts throws a splash', () => {
  const v = createVehicle(stage, ground, 'pogo'), log: SimEvent[] = [];
  v.setHeld(false); v.setAids(LEVELS.medium); v.place(START - 41, -1, true, 0, Math.PI);
  for (let i = 0; i < 440; i++) v.step(STEP, { ...neutral, throttle: 1 }, log);
  expect(log.some(e => e.type === 'splash' && Math.abs(e.pos[2] - 14) < 7)).toBeTrue();
});

test('the short gears stay here', () => {
  for (const id of MONSTERS) {
    const t = tuningFor(id), gears = t.drive.speeds.slice(), ring = arenaTuning(id, t);
    expect(ring.drive.speeds.at(-1)).toBeLessThan(gears.at(-1)!);
    expect(t.drive.speeds).toEqual(gears);
    expect(ring.steering.lock).toBeGreaterThan(t.steering.lock);
  }
  const car = tuningFor('vesper');
  expect(arenaTuning('vesper', car)).toBe(car);
});

test('the horn and the rear axle work before and after putting the truck back on its wheels', () => {
  const v = createVehicle(stage, ground, 'pogo'), c = v.state, run = new ArenaRun(ground, 'pogo', v), log: SimEvent[] = [];
  v.setHeld(false); v.setAids(LEVELS.medium); v.place(28, 14);
  const x = c.pos[0], z = c.pos[2]; c.quat[0] = 1; c.quat[1] = c.quat[2] = c.quat[3] = 0;
  for (let i = 0; i < 95; i++) run.step(STEP, neutral, log);
  expect(c.vel[1]).toBe(0);
  for (let i = 0; i < 8; i++) run.step(STEP, neutral, log);
  expect(c.vel[1]).toBeGreaterThan(1); expect(c.quat[0]).toBeCloseTo(0); expect(c.pos[0]).toBeCloseTo(x, 3); expect(c.pos[2]).toBeCloseTo(z, 3);
  expect(c.wheels[2].steer).toBe(0);
  v.step(STEP, { ...neutral, aero: true, rear: 1 }, log);
  expect(log.some(e => e.type === 'trick')).toBeTrue(); expect(c.wheels[2].steer).toBeLessThan(0);
});

test('just the throttle takes every frame over the jump, back off the bank and away', () => {
  for (const id of MONSTERS) {
    const v = createVehicle(stage, ground, id), c = v.state, run = new ArenaRun(ground, id, v), log: SimEvent[] = [];
    const view = newCamera(), camera = new CameraRig(stage, ground, view);
    camera.setCar(id); v.setAids(LEVELS.medium); v.setHeld(false);
    const gas = { ...neutral, throttle: 1 };
    let height = 0, air = 0, edge = -100, clear = 100, roll = 0, stuck = 0, still = 0, crossed = false, back = false;
    for (let i = 0; i < 120 * 45; i++) {
      log.length = 0; v.step(STEP, gas, log); run.step(STEP, gas, log);
      const [x, y, z] = c.pos;
      edge = Math.max(edge, outside(x, z)); height = Math.max(height, y); air = Math.max(air, c.airTime);
      crossed ||= x > START; back ||= crossed && x < START - 5;
      still = Math.hypot(c.vel[0], c.vel[2]) < 1 ? still + STEP : 0; stuck = Math.max(stuck, still);
      if (i % 2) continue;
      camera.update(c, 'chase', false, 1, 2 * STEP);
      const [cx, cy, cz] = view.pos, row = (outside(cx, cz) - FIRST) / TREAD;
      if (row >= 0) clear = Math.min(clear, cy - LOW - row * RISE);
      roll = Math.max(roll, Math.abs(view.right[1]));
    }
    expect(height).toBeGreaterThan(3.5); expect(air).toBeGreaterThan(.3);
    expect(edge).toBeLessThan(BANK - 2); expect(back).toBeTrue(); expect(stuck).toBeLessThan(2);
    expect(clear).toBeGreaterThan(2); expect(roll).toBe(0);
  }
});

test('strong help lines the truck up with the ramp and lands it level from either side', () => {
  const v = createVehicle(stage, ground, 'pogo'), c = v.state, events: SimEvent[] = [];
  const run = (level: 'medium' | 'strong', d: number) => {
    v.setAids(LEVELS[level]); v.setHeld(false); v.place(START - 37, d, true, 10, -Math.PI / 2);
    const gas = { ...neutral, throttle: 1 };
    let atLip = Infinity, tilt = Infinity, flying = false;
    for (let i = 0; i < 450; i++) {
      v.step(STEP, gas, events);
      if (c.pos[0] > -13.15 && !Number.isFinite(atLip)) atLip = Math.abs(c.pos[2]);
      if (Number.isFinite(atLip) && c.airTime > .14) flying = true;
      if (flying && !c.airTime) { tilt = Math.hypot(c.quat[0], c.quat[2]); break; }
    }
    return { atLip, tilt };
  };
  for (const d of [-3, 3]) {
    const plain = run('medium', d), helped = run('strong', d);
    expect(plain.atLip).toBeGreaterThan(2.8);
    expect(helped.atLip).toBeLessThan(1.5); expect(helped.tilt).toBeLessThan(.02);
  }
});

test('only full help chooses something to hit and it lets the driver turn away', () => {
  const bank = new Bank(3, ground, 'pogo'), p: Vec3 = [-47,0,7];
  bank.setAids(LEVELS.extra); expect(bank.guide(p,-1,0,0,0)).toBe(0);
  bank.setAids(LEVELS.full); expect(bank.guide(p,-1,0,0,0)).toBeLessThan(-.15);
  expect(bank.guide(p,-1,0,0,.21)).toBe(.21);
  p[0] = -32; p[2] = 2;
  expect(bank.guide(p,-1,0,0,.78)).toBe(.78);
});

test('the bicycle, quads and stone wheels turn here and a fall puts the rider back where they came off', () => {
  for (const id of ['secondwind', 'buspass', 'collie', 'six', 'bog', 'candles', 'soletrader', 'billycan'] as const) {
    const v = createVehicle(stage, ground, id), run = new ArenaRun(ground, id, v);
    const events: SimEvent[] = [], hands = { ...neutral }, p = v.state.pos;
    v.setAids(LEVELS.medium); v.setHeld(false); v.place(0);
    let across = 0, step = 0, remount = false;
    for (let i = 0; i < 24 / STEP; i++) {
      const x = p[0], z = p[2];
      hands.steer = i > 450 && i < 690 ? .65 : i > 1060 && i < 1300 ? -.75 : 0;
      hands.brake = id === 'secondwind' && Math.floor(i / 51) % 2 === 0 ? 1 : 0;
      hands.throttle = 1 - hands.brake;
      events.length = 0; v.step(STEP, hands, events); run.step(STEP, hands, events);
      for (const e of events) if (e.type === 'trick' && e.what === 'mount') remount = true;
      step = Math.max(step, Math.hypot(x - p[0], z - p[2])); across = Math.max(across, Math.abs(p[2]));
    }
    expect(across).toBeGreaterThan(20);
    if (id === 'candles') expect(remount).toBeTrue();
    expect(step).toBeLessThan(.5);
  }
});

test('rescue by hand or after a roll cannot pay for the hop or keep the clock going', () => {
  const v = createVehicle(stage, ground, 'stilts'), run = new ArenaRun(ground, 'stilts', v, { ...stage, spec: POINTS }), log: SimEvent[] = [];
  v.setHeld(false); v.setAids(LEVELS.medium);
  const c = v.state, board = run.chain!;
  c.quat[0] = 1; c.quat[1] = c.quat[2] = c.quat[3] = 0; c.airTime = .6;
  for (let i = 0; i < 100; i++) run.step(STEP, neutral, log);
  expect(c.vel[1]).toBeGreaterThan(2);
  for (let i = 0; i < 10800 - 100; i++) {
    if (i && !(i % 120)) run.right();
    log.length = 0; v.step(STEP, neutral, log); run.step(STEP, neutral, log);
  }
  expect(board.score).toBe(0); expect(board.done).toBeTrue();
});

test('the rider can steer a hop in the ring without being steered back onto an imaginary road', () => {
  const fly = (steer: number) => {
    const v = createVehicle(stage, ground, 'piggyback'), c = v.state, log: SimEvent[] = [];
    v.setHeld(false); v.setAids(LEVELS.medium); v.place(START + 10, 11, true, 6, Math.PI / 2);
    const hands = { ...neutral, throttle: .4 };
    for (let j = 0; j < 96; j++) v.step(STEP, hands, log);
    const heading = () => { const [x,y,z,w] = c.quat; return Math.atan2(2*(x*z+y*w), 1-2*(x*x+y*y)); };
    const before = heading(), hop = { ...hands, aero: true, steer };
    for (let j = 0; j < 180; j++) v.step(STEP, hop, log);
    expect(c.airTime).toBeGreaterThan(1.4);
    return heading() - before;
  };
  expect(Math.abs(fly(0))).toBeLessThan(.06);
  expect(Math.abs(fly(.65))).toBeGreaterThan(.3);
});
