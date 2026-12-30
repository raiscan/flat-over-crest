import { expect, test } from 'bun:test';
import { CIRCUITS, DUST, OPEN, RANDOM, Surface, type Fit, type GroundHit } from '../../src/contracts.ts';
import { settle } from '../../src/gfx/animals/place.ts';
import { flocksOf } from '../../src/gfx/animals/birds.ts';
import { CLEARANCE, updateSpectator } from '../../src/gfx/props/crowd.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { smoothSteering } from '../../src/game/input.ts';
import { RunTape, vehicleState } from '../../src/game/pose.ts';
import { Ghost, packGhost } from '../../src/game/records.ts';
import { overEdge, Rescue, RUN_UP, stranded } from '../../src/game/rescue.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { planVoice, stageBank, VOICE_COMMON, type VoiceSheet } from '../../src/audio/voice.ts';
import { Calls, Welcome } from '../../src/game/rules.ts';
import { coDrivers } from '../../src/shared/codrivers.ts';
import { suits } from '../../src/shared/fit.ts';
import { TEAM } from '../../src/sim/tuning.ts';
import { createBot, createVehicle, referenceTime } from '../../src/sim/index.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { checkNotes, checkRoad, checkThings, checkTiles } from './checks.ts';

const spec = stageById('nose-1')!, stage = await generateStage(spec), g = createGround(stage), r = stage.road, b = -r.s0;
const pins = [4075, 4270, 4465, 4660, 4830];
const point = (s: number, d = 0, up = 0) => {
  const i = s + b, x = r.x[i]! + d * Math.cos(r.psi[i]!), z = r.z[i]! - d * Math.sin(r.psi[i]!);
  return [x, g.height(x, z) + up, z] as const;
};

test('one hill, separate from every series, and nine splits', () => {
  for (const list of [OPEN, RANDOM, CIRCUITS, DUST]) expect(list).not.toContain(spec.place);
  expect(stage.splits).toEqual([470, 1300, 1880, 2625, 3100, 3910, 4940, 5640, 6350]);
  const cameras = stage.cameras.filter(c => c.kind !== 'heli');
  for (const s of [2200, 2800, 3650, 4500, 5150, 5860, 6660]) expect(cameras.some(c => Math.abs(c.s - s) < 95)).toBe(true);
  expect(checkRoad(makePlan(spec))).toEqual([]); expect(checkTiles(stage)).toEqual([]); expect(checkThings(stage)).toEqual([]); expect(checkNotes(stage)).toEqual([]);
  expect(r.length).toBe(6727); expect(r.y[b + r.length]! - r.y[b]!).toBeCloseTo(706.2, 1);
}, 60000);

test('the five levels of ground fit in 120 MB', () => {
  let bytes = 0;
  for (const level of stage.terrain.levels) for (const data of Object.values(level)) if (ArrayBuffer.isView(data)) bytes += data.byteLength;
  expect(bytes).toBeLessThan(120e6);
});

test('the cows graze in High Pasture and stay clear of the road', () => {
  const land = settle(stage, g), cows = land.groups.filter(q => q.names === 'cow');
  expect(cows.length).toBeGreaterThan(0);
  for (const herd of cows) {
    expect(herd.s).toBeWithin(3170, 3333);
    for (const a of land.animals.slice(herd.first, herd.first + herd.count)) {
      let room = Infinity;
      for (let i = 0; i < r.count; i++) room = Math.min(room, Math.hypot(r.x[i]! - a.x, r.z[i]! - a.z) - Math.max(r.halfL[i]!, r.halfR[i]!));
      expect(room).toBeGreaterThan(a.kind.clear - .01);
    }
  }
  expect(flocksOf(stage, g, land.roosts, land.hides).birds.length).toBeGreaterThan(0);
});

test('a long straight wall, five different hairpins and one in five above the snow', () => {
  expect(r.k.slice(b + 2623, b + 3024).every(v => Math.abs(v) < .00001)).toBe(true);
  expect(pins.map(s => Math.round(1 / r.k[b + s]!))).toEqual([-22, 17, -15, 24, -18]);
  expect(r.bank[b + pins[3]!]!).toBeGreaterThan(.09);
  expect(Math.min(...r.grade.slice(b + 6500, b + 6660))).toBeGreaterThan(.19);
  const hit = {} as GroundHit, wrong: number[] = [];
  for (let s = 0; s <= r.length; s++) if (g.sample(r.x[b + s]!, r.z[b + s]!, hit).surface !== r.surface[b + s]) wrong.push(s);
  expect(wrong).toEqual([]);
  expect([0, 1540, 2820, 3360, 4465, 5820, 6000, 6510].map(s => r.surface[b + s])).toEqual([
    Surface.Tarmac, Surface.WetTarmac, Surface.Tarmac, Surface.Gravel, Surface.Tarmac, Surface.Snow, Surface.Ice, Surface.Gravel,
  ]);
});

test('the driver sees five flags across the hollow, the dam from the ladder and the steeple from the dam', () => {
  const sees = ([x, y, z]: ReturnType<typeof point>, [X, Y, Z]: ReturnType<typeof point>) => {
    const n = Math.ceil(Math.hypot(X - x, Z - z));
    for (let i = 1; i < n; i++) if (g.height(x + (X - x) * i / n, z + (Z - z) * i / n) >= y + (Y - y) * i / n) return false;
    return true;
  };
  expect(pins.map(s => sees(point(3700, 0, 2), point(s, 0, 3)))).toEqual([true, true, true, true, true]);
  for (const s of [4075, 4465, 5100]) expect(sees(point(s, 0, 3), point(2840, 0, 3))).toBe(true);
  expect(sees(point(2820, 2.9, 2.7), [-32, 39, -147])).toBe(true);
  expect(point(2030)[1] - point(2030, 80)[1]).toBeGreaterThan(100);
  for (const s of [5010, 5200, 5350, 5480]) for (const d of [-18, 18]) expect(point(s)[1] - point(s, d)[1]).toBeGreaterThan(20);
});

test('the campers stand clear of the road, and all five bends have a crowd behind the tape', () => {
  const here = (kind: string) => stage.props.filter(p => p.type === kind && p.s >= 3900 && p.s <= 4910);
  expect(here('parked').length).toBeGreaterThan(5);
  expect(here('parked').every(p => Math.abs(p.d) > 12)).toBe(true);
  expect(here('crowd').length).toBe(here('tape').length);
  for (const s of pins) {
    expect(here('crowd').some(p => Math.abs(p.s - s) < 34)).toBe(true);
    expect(here('flare').some(p => Math.abs(p.s - s) < 34)).toBe(true);
  }
  const hit = {} as GroundHit; let gap = Infinity;
  for (const p of here('crowd')) {
    const path = p.path!;
    for (let i = 0; i < path.length; i += 3) {
      g.sample(path[i], path[i + 2], hit);
      gap = Math.min(gap, Math.abs(hit.d) - (hit.d > 0 ? r.halfR : r.halfL)[Math.round(hit.s) + b]);
    }
  }
  expect(gap).toBeGreaterThan(5);
});

test('everybody has a bank to stand on and moves in time for a car coming straight at them', () => {
  const { people } = layOut(stage, g), hit = {} as GroundHit, car = vehicleState();
  let bank = 1, near = Infinity;
  for (const p of people) {
    g.sample(p.x, p.z, hit); bank = Math.min(bank, hit.ny);
    const i = Math.round(hit.s) + b, x = p.x - r.x[i]!, z = p.z - r.z[i]!;
    car.speed = 30; car.vel[0] = 30 * x / Math.hypot(x, z); car.vel[2] = 30 * z / Math.hypot(x, z);
    for (let n = -42; n <= 16; n++) {
      car.pos[0] = p.homeX + n * car.vel[0] / 60; car.pos[2] = p.homeZ + n * car.vel[2] / 60;
      updateSpectator(p, g, 1 / 60, car);
      near = Math.min(near, Math.hypot(p.x - car.pos[0], p.z - car.pos[2]));
    }
  }
  expect(people.length).toBeGreaterThan(800); expect(bank).toBeGreaterThan(.8); expect(near).toBeGreaterThan(CLEARANCE);
});

test('a car stranded just below the ridge gets the same three seconds as one far off the road', () => {
  const v = createVehicle(stage, g, 'vesper', { ...TEAM, ...suits(spec, 'vesper') }), c = v.state, dt = 1 / 60;
  const rescue = new Rescue(), wait = { steer: 0, brake: 0, handbrake: 0, throttle: 0, shiftDown: false, shiftUp: false };
  const at = 5225 + b, psi = r.psi[at]!;
  v.place(5225, 2.7, true, 18);
  c.vel[0] = 4 * Math.cos(psi) - 18 * Math.sin(psi); c.vel[2] = -4 * Math.sin(psi) - 18 * Math.cos(psi);
  let fallen = 0, caught = 0;
  for (let i = 1; i <= 360; i++) {
    v.step(dt, wait, []);
    const below = overEdge(stage, c, Math.round(c.s) + b);
    if (below && !fallen) fallen = i;
    if (rescue.step(c, wait, r, g, dt, below) !== 'no') { caught = i; break; }
  }
  expect(fallen).toBeGreaterThan(0); expect((caught - fallen) * dt).toBeWithin(2.95, 3.1);
  expect(c.d).toBeWithin(5, 19.99);
});

test('whoever comes to a stop on the blue ice is over it after one run-up from the snow', () => {
  expect([5929, 5931, 6014, 6016, 6018].map(s => stranded(stage, s, { vel: [0, 0, 0] }))).toEqual([false, true, true, true, false]);
  // R on the move is no way to a faster time. Nor does any other road give one.
  for (const vel of [[2.1, 0, 0], [0, 0, 2.1], [-2, 1, 2]] as [number, number, number][]) expect(stranded(stage, 5990, { vel })).toBe(false);
  expect(stranded({ spec: stageById('fjell-1')! }, 5990, { vel: [0, 0, 0] })).toBe(false);
  const dt = 1 / 120;
  for (const id of ['pip', 'conker', 'errand', 'tabby'] as const) {
    const fit = { ...TEAM, ...suits(spec, id) }, v = createVehicle(stage, g, id, fit), c = v.state, bot = createBot(stage, .8, id, fit), rescue = new Rescue();
    for (const from of [5990, 6015.4]) {
      let saves = 0; v.setAids(LEVELS.strong); v.place(from); rescue.clear();
      for (let i = 0; i < 30 / dt && c.s < 6040; i++) {
        const hands = bot.control(c, dt); v.step(dt, hands, []);
        if (rescue.step(c, hands, r, g, dt) !== 'no') { expect(stranded(stage, c.s, c)).toBe(true); saves++; v.place(RUN_UP, 0, false, 14); rescue.clear(); }
      }
      expect([id, from, saves < 2, c.s > 6040]).toEqual([id, from, true, true]); if (from < 6000) expect(saves).toBe(1);
    }
  }
});

test('even a key held down all the way does not steer a beginner off the ridge', () => {
  for (const id of ['vesper', 'lighthouse', 'longweekend', 'daft'] as const) for (const steer of [-1, 1]) {
    const v = createVehicle(stage, g, id, TEAM), c = v.state, dt = 1 / 120;
    v.setAids(LEVELS.full); v.place(4900);
    const held = { steer, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
    let spare = Infinity;
    for (let n = 0; n < 120 * 100 && c.s < 5640; n++) {
      v.step(dt, held, []);
      spare = Math.min(spare, (c.d > 0 ? r.halfR : r.halfL)[Math.round(c.s) + b]! - Math.abs(c.d));
    }
    expect([id, steer, c.s >= 5640, spare > 0]).toEqual([id, steer, true, true]);
  }
}, 30000);

test('switching between full left and full right still leaves a margin in the gorge and on the ridge', () => {
  // As it leaves the garage, then a bike with every engine upgrade on a poor choice of tyres.
  const bike: Fit = { ...TEAM, ...suits(spec, 'tabby'), engine: 3, tyres: 'road' };
  for (const [id, fit, phase] of [['tarn', TEAM, 0], ['tabby', bike, 48]] as const) {
    const v = createVehicle(stage, g, id, fit), c = v.state, dt = 1 / 120;
    v.setAids(LEVELS.full);
    const gas = { throttle: 1, brake: 0, handbrake: 0, steer: 0, shiftUp: false, shiftDown: false };
    let spare = Infinity;
    for (let i = 0; i < 500 * 120 && c.s < r.length; i++) {
      gas.steer = smoothSteering(gas.steer, (i + phase) % 470 < 235 ? -1 : 1, c.speed, dt);
      v.step(dt, gas, []);
      const at = Math.min(r.count - 1, Math.round(c.s) + b);
      spare = Math.min(spare, (c.d > 0 ? r.halfR : r.halfL)[at]! - Math.abs(c.d));
      if (spare < 0) break;
    }
    expect(spare, id).toBeGreaterThan(.5);
    expect(c.s, id).toBeGreaterThanOrEqual(r.length);
  }
}, 30000);

test('the calls, including every place to start again, join from what all the co-drivers have already said', async () => {
  const calls = new Calls(stage.notes)['calls'];
  expect(calls.length).toBeGreaterThan(45);
  for (const id of coDrivers()) {
    const sheet: VoiceSheet = await Bun.file(`assets/audio/voices/${id}/codriver.json`).json(), banks = [stageBank(sheet, spec.id), VOICE_COMMON];
    const missing = [...calls.map(c => c.clips), new Welcome().words(spec.id, spec.place)].filter(clips => {
      const pieces = planVoice(clips, sheet, banks);
      return pieces.map(p => p.key).join('+') !== clips.join('+') || pieces.some(p => !(p.seconds > 0 && p.at >= 0));
    });
    expect(missing, id).toEqual([]);
  }
});

test('one set of tyres, stiff springs and short gears are quicker here', () => {
  const team = suits(spec), time = (adjust: Partial<Fit>) => referenceTime(stage, g, 1, 'vesper', { ...TEAM, ...team, ...adjust });
  const best = time({});
  expect(time({ tyres: 'team' })).toBe(best);
  for (const other of [time({ tyres: 'snow' }), time({ tyres: 'road' }), time({ springs: -1 }), time({ gears: 1 }), time(TEAM)]) expect(other).toBeGreaterThan(best);
}, 60000);

test('a car, a motorbike and a truck reach the observatory without help and their ghosts follow', () => {
  for (const id of ['vesper', 'conker', 'daft'] as const) {
    const fit = { ...TEAM, ...suits(spec, id) }, v = createVehicle(stage, g, id, fit), c = v.state, bot = createBot(stage, 1, id, fit), dt = 1 / 60;
    const tape = new RunTape(); tape.push(c, 0);
    let hop = 0, wide = 0, n = 0;
    for (; n < 60 * 520 && c.s < r.length; n++) {
      v.step(dt, bot.control(c, dt), []); tape.push(c, (n + 1) * dt);
      if (c.s < 320) hop = Math.max(hop, c.airTime);
      wide = Math.max(wide, Math.abs(c.d));
    }
    if (id === 'vesper') expect(hop).toBeWithin(.15, .58);
    expect([id, c.s >= r.length, wide < 4]).toEqual([id, true, true]);
    const packed = packGhost(tape, r, spec, id), ghost = Ghost.open(packed, r, spec)!, car = vehicleState();
    expect(Ghost.carOf(packed)).toBe(id);
    let miss = 0;
    for (let t = 0; t < tape.duration; t++) {
      tape.sample(t, car); const there = ghost.sample(t);
      for (let i = 0; i < 3; i++) miss = Math.max(miss, Math.abs(there.pos[i] - car.pos[i]));
    }
    expect(miss).toBeLessThan(.01); expect(ghost.sample(ghost.duration).pos[1]).toBeGreaterThan(709);
  }
}, 60000);
