import { describe, expect, test } from 'bun:test';
import { Hit, Surface, type Controls, type SimEvent } from '../../src/contracts.ts';
import { LINES, lineOf, odd, rider, saddled } from '../../src/shared/privateer/cars.ts';
import { FAULT, FAULTS, PER_KM, canHave, knock, thump, type FaultId, type Hurt } from '../../src/shared/privateer/faults.ts';
import { newFit } from '../../src/shared/privateer/motor.ts';
import { find } from '../../src/shared/privateer/paper.ts';
import { FULL, GROUP, GROUPS, groupOf, steps, type Parts } from '../../src/shared/privateer/parts.ts';
import { readMotor } from '../../src/game/privateer.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Powertrain } from '../../src/sim/powertrain.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import { ROAD } from '../../src/sim/road.ts';
import { tuningFor, type Tuning } from '../../src/sim/tuning.ts';
import { bench, createOwned, kilowatts, sound, tuned, type Build } from '../../src/sim/workshop.ts';
import { Rng } from '../../src/shared/rng.ts';
import { fixture, gas, run } from '../sim/fixture.ts';

const build = (id: Build['id'], parts: Parts = {}, ills: Build['ills'] = {}): Build => ({ id, parts, ills, side: 1, fit: newFit() });
/** those whose model is still being built as well */
const all = Object.keys(LINES) as Build['id'][], works = all.filter(id => !lineOf(id).humble);
/** their finished machine is not the rally car of the normal game: the works never made one, or hardly made it stronger */
const own: Build['id'][] = ['citizen', 'errand', 'dripper', 'teatime', 'twostep'];

describe('a knock in the market', () => {
  const road = (kind: number, goods?: string) => {
    const { stage, ground } = fixture(); stage.spec.place = 'medina';
    stage.colliders.segments = Float32Array.of(0, -8, 0, -8, .4, 1.15, kind);
    if (goods === 'sign') {
      stage.props.push({ type: 'arrow_R', s: 8, d: 0, x: 0, y: 0, z: -8, yaw: 0 }, { type: 'market:stall_spice', s: 8, d: 1.2, x: 1.2, y: 0, z: -8, yaw: 0 });
      stage.colliders.segments = new Float32Array(); stage.colliders.circles = Float32Array.of(0, -8, .16, 1.2, Hit.Post);
    } else if (goods) stage.props.push({ type: 'market:' + goods, s: 8, d: 0, x: 0, y: 0, z: -8, yaw: 0 });
    return createOwned(stage, ground, build('vesper', FULL));
  };
  test('rescue leaves a jar broken until the next start', () => {
    const car = road(Hit.Fence, 'jar'), pass = (again?: boolean) => {
      const hits: SimEvent[] = []; car.place(0, 0, again, 20); run(car, 45, gas(), hits);
      return hits.filter(e => e.type === 'impact' && e.kind === Hit.Fence).length;
    };
    expect([pass(), pass(false), pass()]).toEqual([1, 0, 1]);
  });
  test('the repair list tells the goods apart from a fence and a post', () => {
    const sign = road(Hit.Post, 'sign'); sign.place(0, 0, true, 20); run(sign, 45, gas()); expect(sign.strain.blame.body?.by).toBe('a post');
    for (const [kind, goods, other] of [[Hit.Fence, 'jar', 'a fence'], [Hit.Post, 'cart', 'a post']] as const) {
      for (const what of [goods, undefined]) {
        const car = road(kind, what); car.place(0, 0, true, 20); run(car, 45, gas());
        expect(car.strain.blame.body?.by).toBe(what ? 'the market goods' : other);
      }
    }
  });
});

describe('from the dealer to the works', () => {
  test('with every part a rally car is the real one of the normal game, to the last digit, whatever is chosen for it, and a bike or a truck is that but for its weight and what was found in its engine', () => {
    for (const id of works) for (const fit of [newFit(), { tyres: 'snow', springs: 1, gears: -1, engine: 0 } as const]) { const full = sound({ id, parts: FULL, fit }), real = tuningFor(id, fit, true); if (id === 'daft') /* has become the Dafter, all but its engines */ { const last = tuningFor('dafter', fit, true, true); expect(full).toEqual({ ...last, drive: { ...last.drive, torque: real.drive.torque } }); } else if (own.includes(id)) { expect(full).toEqual(tuningFor(id, fit, true, true)); expect({ ...full, drive: null }).toEqual({ ...real, drive: null }); expect(kilowatts(full)).toBeGreaterThan(kilowatts(real) * 1.05); } else if (lineOf(id).tuned) { const { mass, yawInertia, pitchInertia, rollInertia } = full.chassis, k = mass / real.chassis.mass; expect(k, id).toBeWithin(.95 - 1e-9, 1); expect(full).toEqual({ ...real, chassis: { ...real.chassis, mass, yawInertia, pitchInertia, rollInertia }, drive: { ...real.drive, torque: full.drive.torque } }); expect([yawInertia / real.chassis.yawInertia, pitchInertia / real.chassis.pitchInertia, rollInertia / real.chassis.rollInertia].every(x => Math.abs(x - k) < 1e-12), id).toBe(true); } else if (id === 'cabbage') expect(full).toEqual({ ...real, drive: { ...real.drive, diesel: true } }); else expect(full).toEqual(real); }
  });
  test('the tractor is what it was before there were real cars, part by part', () => {
    const print = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); }, text = (t: Tuning) => JSON.stringify(t, (k, v) => (k === 'diesel' || k === 'aero' || k === 'blockLoss' /* no barrier was made of plastic */ || ['balance', 'air', 'feet', 'lead', 'chain', 'rough', 'beam'].includes(k) && !v || k === 'rolling' && v === 1 ? undefined : k === 'surfaces' ? v.slice(0, 16) /* there was no desert then */ : v));
    expect([{}, { engine: 1, gearbox: 1, body: 2 }, { engine: 2, diffs: 1, suspension: 2, tyres: 1 }, FULL].map(parts => print(text(sound({ id: 'bull', parts, fit: newFit() }))))).toEqual(['y04hhr', '1ff40n8', '1x5urd', '12br906']);
  });
  test('the dealer has the road car: its own limit, as many gears as it had, and a better box makes it no slower on the straight than its cogs do', () => {
    for (const id of all) { const r = ROAD[id]; if (!r) continue; const t = sound({ id, parts: {}, fit: newFit() }), e = sound({ id, parts: { engine: 3 }, fit: newFit() }), g = sound({ id, parts: { gearbox: 1 }, fit: newFit() }), best = sound({ id, parts: FULL, fit: newFit() }), ratio = (x: Tuning, i: number) => x.drive.limit / x.drive.speeds[i]!;
      expect(t.drive.limit).toBe(r.limit); expect(t.drive.speeds.length).toBe(r.speeds.length); for (const [i, x] of t.drive.speeds.entries()) expect(x).toBeCloseTo(r.speeds[i]!, 9);
      expect(e.drive.limit).toBe(best.drive.limit); for (let i = 1; i < r.speeds.length; i++) expect(ratio(e, i), id).toBeCloseTo(ratio(t, i), 6); // the same cogs behind another engine
      expect(g.drive.speeds.length).toBe(best.drive.speeds.length); expect(g.drive.limit).toBe(r.limit);
      for (const x of [t, e, g, best]) { const { speeds: v, shiftUp, shiftDown, limit } = x.drive; expect(shiftUp).toBeLessThan(limit); for (let i = 2; i < v.length; i++) { expect(v[i]!, id).toBeGreaterThan(v[i - 1]!); expect(shiftUp * v[i - 1]! / v[i]!, `${id} ${i}`).toBeGreaterThan(shiftDown); } } }
  });
  test('one of them is pulled by its front wheels, until somebody pays for a back axle', () => { const rear = (diffs: number) => sound({ id: 'baram', parts: { diffs }, fit: newFit() }).drive.rearShare; expect(rear(0)).toBe(0); expect(rear(1)).toBeWithin(0.1, 0.4); expect(rear(2)).toBe(tuningFor('baram', undefined, true).drive.rearShare); });
  test('the works made every car lighter and stronger than the dealer had it', () => { for (const id of works) { const road = lineOf(id), b = bench(build(id, FULL)); expect(b.weight).toBeLessThan(road.kg + rider(id)); expect(b.power).toBeGreaterThan(road.kw); } });
  test('a car from the dealer weighs, pulls and shifts as its line says', () => { for (const id of all) { const b = bench(build(id)), l = lineOf(id); expect(b.weight).toBe(l.kg + rider(id)); expect(b.power).toBeCloseTo(l.kw, id === 'daft' ? 1 : 5) /* the van's engine has a table of its own */; expect(b.shift).toBe(l.shift); if (odd(id)) expect(b.sprint).toBeGreaterThan(3); /* some never get there */ else if (id === 'halfstep') expect(b.sprint).toBe(Infinity); else if (id === 'passe') expect(b.sprint).toBeWithin(10, 17); else if (id === 'feedbag') expect(b.sprint).toBeWithin(19, 23); else if (l.diesel) expect(b.sprint).toBeGreaterThan(id === 'cabbage' ? 35 : 40); else if (id === 'ladybird' || id === 'brolly' || id === 'turnip') expect(b.sprint).toBeWithin(20, 32); else expect(b.sprint).toBeLessThan(20); } });
  test('60 mph comes a little before 100 km/h, and is a little easier to lose again', () => { for (const id of all) for (const parts of [{}, FULL]) { const { sprint, stop, sixty } = bench(build(id, parts)); if (Number.isFinite(sprint)) expect(sixty.sprint / sprint).toBeWithin(odd(id) ? 0.7 : 0.8, 0.99); /* the big diesel van never gets there on gravel */ expect(sixty.stop / stop).toBeWithin(0.88, 0.96); } });
  test('no step makes it slower off the line or longer to stop than it was at the dealer\'s', () => {
    for (const id of ['vesper', 'pip', 'errand'] as const) { const road = bench(build(id)); for (const g of GROUPS) for (let n = 1; n <= steps(g); n++) { const b = bench(build(id, { [g]: n })); expect(b.power).toBeGreaterThanOrEqual(road.power - 1e-9); expect(b.sprint, `${id} ${g} ${n}`).toBeLessThan(road.sprint * (id === 'errand' ? 1.07 : 1.02) + 0.05); expect(b.stop).toBeLessThan(road.stop * 1.05); } expect(bench(build(id, FULL)).sprint).toBeLessThan(road.sprint * 0.75); }
  });
});

describe('faults', () => {
  test('every one that can be felt changes the car, or what the road does to it', () => {
    const whole = tuned(build('vesper')), onTheRoad: FaultId[] = ['radiator', 'sump', 'wiring', 'lamp']; for (const f of FAULTS) { const ill = tuned(build('vesper', {}, { [f]: 0.8 })); if (FAULT[f].quiet || onTheRoad.includes(f)) expect(ill).toEqual(whole); else expect(ill).not.toEqual(whole); }
    expect(bench(build('vesper', {}, { engine: 0.9 })).sprint).toBeGreaterThan(bench(build('vesper')).sprint * 1.2); expect(bench(build('vesper', {}, { clutch: 0.95 })).sprint).toBeGreaterThan(bench(build('vesper')).sprint * 1.05); expect(bench(build('vesper', {}, { discs: 1, tyres: 1 })).stop).toBeGreaterThan(bench(build('vesper')).stop * 1.1);
  });
  test('it breaks where it is hit, and a guard is worth its weight', () => {
    const hits = (...how: Parameters<typeof knock> extends [...infer A, infer _T, Hurt] ? A : never) => { const all: Partial<Record<FaultId, number>> = {}; knock(...how, { guard: false, suspension: 0, cage: false }, (f, x) => { all[f] = (all[f] ?? 0) + x; }); return all; };
    const nose = hits(Hit.Tree, 15, 1, 0), side = hits(Hit.Tree, 15, 0, 1), tail = hits(Hit.Tree, 15, -1, 0); expect(nose.radiator).toBeGreaterThan(0.3); expect(nose.lamp).toBe(1); expect(side.steering).toBeGreaterThan(0.3); expect(side.radiator).toBeUndefined(); expect(tail.exhaust).toBeGreaterThan(0.3); expect(hits(Hit.Bush, 25, 1, 0)).toEqual({}); expect(hits(Hit.Tree, 2, 1, 0)).toEqual({});
    let bare = 0, plated = 0; thump(9, true, { guard: false, suspension: 0, cage: false }, (f, x) => { if (f === 'sump') bare += x; }); thump(9, true, { guard: true, suspension: 0, cage: false }, (f, x) => { if (f === 'sump') plated += x; }); expect(plated).toBeLessThan(bare * 0.2);
  });
});

test('a bought Matador takes automatic and manual rear steering and can switch both off', () => {
  const { stage, ground } = fixture(), truck = createOwned(stage, ground, build('moonster')), w = truck.state.wheels;
  truck.place(0);
  run(truck, 50, { ...gas(0, 1), rear: 0 });
  expect(w[0].steer).toBeLessThan(-.1);
  expect(w[2].steer).toBeCloseTo(-w[0].steer / 9, 5);
  run(truck, 20, { ...gas(0), rear: 1 });
  expect(w[3].steer).toBeCloseTo(-11 * Math.PI / 180, 5);
  run(truck, 1, gas(0)); expect(w[2].steer).toBe(0); expect(w[3].steer).toBe(0);
});

describe('on the road', () => {
  const go: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  const run = (m: Build, seconds: number, drive: Partial<Controls> = {}) => { const { stage, ground } = fixture(), car = createOwned(stage, ground, m), events: SimEvent[] = []; car.place(0); for (let i = 0; i < seconds * 60; i++) { events.length = 0; car.step(1 / 60, { ...go, ...drive }, events); } return car; };
  test('the works car with nothing wrong drives exactly as the game drives it', () => {
    const { stage, ground } = fixture(), a = createOwned(stage, ground, build('vesper', FULL)), b = createVehicle(stage, ground, 'vesper', tuningFor('vesper', newFit(), true)), ea: SimEvent[] = [], eb: SimEvent[] = []; a.place(0); b.place(0);
    for (let i = 0; i < 240; i++) { const c = { ...go, steer: i > 60 ? 0.2 : 0 }; a.step(1 / 60, c, ea); b.step(1 / 60, c, eb); } expect(a.state.pos).toEqual(b.state.pos); expect(a.state.rpm).toBe(b.state.rpm);
  });
  test('tread lasts to the line, even when other wear changes the car on the way', () => {
    const m = build('vesper', FULL, { tyres: .2499, discs: .0399 }), car = run(m, 14);
    expect(car.strain.ills.tyres).toBeGreaterThan(.25); expect(car.strain.news).not.toContain('tyres');
    expect(car.tuning.drive.brake).toBeLessThan(tuned(m).drive.brake);
    expect(car.tuning.surfaces).toEqual(tuned(m).surfaces);
    const next = tuned({ ...m, ills: car.strain.ills });
    expect(next.surfaces[0][0]).toBeLessThan(car.tuning.surfaces[0][0]);
  });
  test('oil below the warning costs nothing, and boiling takes power before it takes an engine', () => {
    const rate = (m: Build) => { const { ills, metres } = run(m, 15).strain; return ills.engine! * 1000/metres; };
    expect(rate(build('vesper', {}, { sump: .249 }))).toBeCloseTo(PER_KM.engine, 9);
    expect(rate(build('vesper', {}, { sump: 1 }))).toBeWithin(PER_KM.engine*2,PER_KM.engine*4);
    const m = build('vesper', {}, { radiator: 1 }), hot = run(m, 25), cold = run(build('vesper'), 25);
    expect(hot.strain.news).toContain('boiling'); expect(hot.state.speed).toBeLessThan(cold.state.speed);
    expect(hot.strain.ills.engine).toBeCloseTo(hot.strain.metres/1000*PER_KM.engine, 8);
    const late = run(m, 110).strain;
    expect(late.ills.engine).toBeGreaterThan(late.metres/1000*PER_KM.engine*2);
    expect(late.ills.engine).toBeLessThan(.015);
  });
  test('bent steering pulls to its side, a hole in the radiator boils, and miles wear', () => {
    const left = run({ ...build('vesper', {}, { steering: 1 }), side: -1 }, 5, { throttle: 0.5 }), right = run({ ...build('vesper', {}, { steering: 1 }), side: 1 }, 5, { throttle: 0.5 }); expect(left.state.d).toBeLessThan(-0.3); expect(right.state.d).toBeGreaterThan(0.3);
    const hot = run(build('vesper', {}, { radiator: 1 }), 14), cool = run(build('vesper'), 14); expect(hot.strain.heat).toBeGreaterThan(cool.strain.heat * 1.3); expect(cool.strain.ills.tyres).toBeGreaterThan(0); expect(cool.strain.metres).toBeGreaterThan(100);
  });
  test('whoever has broken everything still creeps up the steepest hill, boiling, smoking and slipping', () => {
    for (const id of all) { // the career has no hill above 13 per cent. Not the steering: it would drive in circles
      const { stage, ground } = fixture(Surface.Gravel, s => Math.max(0, s) * 0.13), ills = Object.fromEntries(FAULTS.filter(f => canHave(id, f) && f !== 'steering').map(f => [f, 1])), car = createOwned(stage, ground, build(id, {}, ills)), events: SimEvent[] = []; car.place(0); let from = 0;
      for (let i = 0; i < 50 * 60; i++) { events.length = 0; car.step(1 / 60, go, events); if (i === 40 * 60) from = car.state.s; } if (canHave(id, 'radiator')) expect(car.strain.heat).toBeGreaterThan(1); expect([id, car.state.s - from > 10 * 2]).toEqual([id, true]);
    }
  });
  test('the little blue four carries its weight at the back and turns in harder on a lift', () => {
    for (const parts of [{}, FULL]) {
      const { stage, ground } = fixture(), t = sound(build('givre', parts));
      const yaw = (lift: boolean) => {
        const car = createVehicle(stage, ground, 'givre', t);
        car.place(0, 0, true, 18); car.setAids(null);
        for (let i = 0; i < 54; i++) car.step(1 / 60, { ...go, throttle: lift && i >= 36 ? 0 : .38, steer: .24 }, []);
        return Math.abs(car.state.angVel[1]);
      };
      expect(t.chassis.front).toBeLessThan(.4);
      expect(t.drive.rearShare).toBe(1);
      expect(yaw(true)).toBeGreaterThan(yaw(false));
    }
  });
  test('the belt makes the back tyres pull at once, even below the middle of the dial', () => {
    for (const parts of [{}, FULL]) {
      const tune = sound(build('sbuffo', parts)), train = new Powertrain(tune), car = vehicleState();
      train.automatic = false; car.gear = 2; car.rpm = 2500;
      train.update(car, false, 1, 0, 0, 0, []);
      expect(train.torque(0, 0)).toBe(0);
      expect(train.torque(2, 0)).toBeGreaterThan(0);
      expect(car.boost).toBe(0);
      expect(tune.drive.torque[2]).toBeGreaterThan(.72 * Math.max(...tune.drive.torque));
    }
  });
  test('the small turbo takes time to fill and then drives the rear wheels only', () => {
    for (const parts of [{}, FULL]) {
      const tune = sound(build('bousculade', parts)), train = new Powertrain(tune), car = vehicleState();
      car.gear = 2; train.automatic = false;
      const press = () => {
        car.rpm = 4850;
        train.update(car, false, 1, 0, 0, 0, []);
        return car.boost;
      };
      const first = press();
      for (let i = 0; i < tune.chassis.hz; i++) press();
      expect(first).toBeWithin(0, .11);
      expect(car.boost).toBeGreaterThan(.75);
      expect(train.torque(0, 0)).toBe(0);
      expect(train.torque(2, 0)).toBeGreaterThan(0);
    }
  });
  test('the short-stroke four stays on the high cam when shifted at the red line above second', () => {
    for (const parts of [{}, FULL]) {
      const { drive, chassis } = sound(build('highc', parts));
      expect(drive.torque[8]).toBeGreaterThan(1.15 * drive.torque[5]);
      expect(drive.limit).toBe(9000);
      expect(drive.turboShare).toBe(0);
      expect(drive.rearShare).toBe(1);
      expect(chassis.front).toBeWithin(.48, .52);
      for (let i = 3; i < drive.speeds.length; i++)
        expect(drive.limit * drive.speeds[i - 1] / drive.speeds[i]).toBeGreaterThan(6000);
    }
  });
  test('the raised ten holds the road with long legs and leaves the front wheels pulling', () => {
    for (const parts of [{}, FULL]) {
      const raised = build('pietrisco', parts), low = build('dorata', parts);
      const { chassis, drive } = sound(raised);
      expect(bench(raised).stop).toBeGreaterThan(bench(low).stop);
      expect(bench(raised).sprint).toBeLessThan(bench(low).sprint);
      expect(chassis.bump).toBeGreaterThan(.14);
      expect(chassis.droop).toBeGreaterThan(.14);
      expect(drive.rearShare).toBeWithin(.62, .75);
      expect(drive.shiftTime).toBeLessThan(.09);
      expect(drive.speeds).toHaveLength(8);
      expect(drive.turboShare).toBe(0);
    }
  });
  test('the laden four-door pulls at both axles and needs more room to stop than its smaller stablemate', () => {
    for (const parts of [{}, FULL]) {
      const heavy = build('soprabito', parts), light = build('pietrisco', parts);
      expect(sound(heavy).drive.rearShare).toBeWithin(.45, .56);
      expect(bench(heavy).stop).toBeGreaterThan(bench(light).stop);
      expect(sound(heavy).chassis.yawInertia).toBeGreaterThan(2 * sound(light).chassis.yawInertia);
    }
  });
  test('the old two-door rolls into the corner and the back steps out under power', () => {
    const { stage, ground } = fixture();
    for (const parts of [{}, FULL]) {
      const turn = (id: 'snowbun' | 'highc', throttle = .38) => {
        const v = createVehicle(stage, ground, id, sound(build(id, parts)));
        v.place(0, 0, true, 17); v.setAids(null);
        for (let i = 0; i < 42; i++) v.step(1 / 60, { ...go, throttle: .38, steer: .24 }, []);
        const roll = Math.abs(v.state.quat[2]);
        for (let i = 0; i < 36; i++) v.step(1 / 60, { ...go, throttle, steer: .24 }, []);
        const rear = v.state.wheels.slice(2).reduce((n, w) => n + Math.abs(w.slipLat), 0);
        return { roll, rear };
      };
      const steady = turn('snowbun');
      expect(steady.roll).toBeGreaterThan(turn('highc').roll * 1.5);
      expect(turn('snowbun', 1).rear).toBeGreaterThan(steady.rear * 1.25);
      expect(sound(build('snowbun', parts)).drive.rearShare).toBe(1);
    }
  });
  test('the short six pulls through both axles immediately and stays finite on the cut', () => {
    for (const parts of [{}, { engine: 2 }, FULL]) {
      const tune = sound(build('rattlebag', parts)), train = new Powertrain(tune), c = vehicleState();
      c.gear = 1; c.rpm = tune.drive.launch;
      train.update(c, false, 1, 0, 0, 0, []);
      expect(train.torque(0, 0)).toBeGreaterThan(0);
      expect(train.torque(2, 0)).toBeGreaterThan(train.torque(0, 0));
      expect(c.boost).toBe(0);
      // A spinning wheel can reach exactly the cut even though the automatic changes up early.
      train.automatic = false; c.rpm = tune.drive.limit - 1;
      for (const w of c.wheels) w.spinRate = 220;
      train.update(c, false, 1, 0, 0, 0, []);
      expect(c.rpm).toBe(tune.drive.limit);
      expect(Number.isFinite(train.torque(2, 0))).toBe(true);
    }
  });
  test('the tall four brings in the rear axle as the front tyres slip, and lets it go on the handbrake', () => {
    const car = vehicleState(), train = new Powertrain(sound(build('curvy')));
    car.rpm = 3100;
    const rear = (extra: number, hand = 0) => {
      car.wheels.forEach((wheel, i) => { wheel.spinRate = 19 + (i < 2 ? extra : 0); });
      car.handbrake = hand;
      train.update(car, false, .6, 0, 0, 0, []);
      return train.torque(2, hand);
    };
    expect(rear(0)).toBe(0);
    const some = rear(4);
    expect(some).toBeGreaterThan(0);
    expect(rear(8)).toBeGreaterThan(some);
    expect(rear(8, 1)).toBe(0);
  });
  test('the Shortcrust already drives both axles before the fronts slip, then sends a larger share to the rear', () => {
    for (const parts of [{}, FULL]) {
      const car = vehicleState(), train = new Powertrain(sound(build('shortcrust', parts)));
      car.rpm = 3100;
      const share = (extra: number, hand = 0) => {
        car.wheels.forEach((wheel, i) => { wheel.spinRate = 19 + (i < 2 ? extra : 0); });
        car.handbrake = hand;
        train.update(car, false, .6, 0, 0, 0, []);
        const rear = train.torque(2, hand);
        return rear / (train.torque(0, hand) + rear);
      };
      const rolling = share(0), slipping = share(4);
      expect(rolling).toBeWithin(.1, .25);
      expect(slipping).toBeGreaterThan(rolling);
      expect(share(8)).toBeGreaterThan(slipping);
      expect(share(8, 1)).toBe(0);
    }
  });
  test('the two fastbacks keep their own gears and drive the back wheels after a rebuild', () => {
    for (const parts of [{}, FULL]) for (const id of ['feedbag', 'foldaway'] as const) {
      const setup = sound(build(id, parts)), car = vehicleState(), train = new Powertrain(setup);
      expect(setup.drive.speeds.length - 1).toBe(id === 'feedbag' ? 4 : 5);
      car.rpm = 3000;
      car.wheels.forEach(wheel => { wheel.spinRate = 23; });
      for (let i = 0; i < 48; i++) train.update(car, false, .9, 0, 0, 0, []);
      expect(train.torque(0, 0)).toBe(0);
      expect(train.torque(2, 0)).toBeGreaterThan(0);
      if (id === 'feedbag') expect(car.boost).toBe(0);
      else expect(car.boost).toBeGreaterThan(.2);
    }
  });
  test('the estate pulls hardest in the middle and keeps all six gears after a rebuild', () => {
    for (const parts of [{}, FULL]) {
      const d = sound(build('passe', parts)).drive;
      expect(d.speeds).toHaveLength(7);
      expect(d.rearShare).toBe(0);
      expect(d.torque[2]).toBeGreaterThan(d.torque[1] * 1.75);
      expect(d.torque[3]).toBeGreaterThan(d.torque[5]);
      expect(canHave('passe', 'wiring')).toBe(false);
    }
  });
  test('an old diesel has no sparks: nothing gets damp, nothing burns in the exhaust, and it is in no hurry', () => {
    for (const id of all) for (const parts of [{}, FULL]) expect(tuned(build(id, parts)).drive.diesel, id).toBe(!!lineOf(id).diesel);
    const seen = new Set<string>(); for (let n = 1; n < 80; n++) for (const f in find('errand', new Rng(n), 1).ills) seen.add(f); expect(seen.has('wiring')).toBe(false); expect(seen.size).toBeGreaterThan(10); expect(canHave('pip', 'wiring')).toBe(true);
    expect(readMotor({ id: 'errand', ills: { wiring: 0.8, clutch: 0.5 }, parts: { engine: 2 } })).toMatchObject({ ills: { clutch: 0.5 }, parts: { engine: 2 } });
    const { stage, ground } = fixture(), events: SimEvent[] = [], car = createOwned(stage, ground, build('dripper', FULL)); car.place(0); for (let i = 0; i < 30 * 60; i++) car.step(1 / 60, go, events); expect(events.filter(e => e.type === 'shift').length).toBeGreaterThan(2); expect(events.some(e => e.type === 'backfire')).toBe(false);
    expect(groupOf('errand', 'engine').steps.map(s => s.name)).toContain('Turbocharger'); expect(groupOf('errand', 'gearbox')).toBe(GROUP.gearbox); expect(groupOf('baram', 'diffs').name).toBe('Drive');
  });
  test('an electric car has no clutch to burn and no exhaust to lose, neither in the advertisement nor on the road', () => {
    const petrol: FaultId[] = ['engine', 'clutch', 'synchros', 'radiator', 'sump', 'exhaust'], seen = new Set<string>(); for (let n = 1; n < 60; n++) for (const f in find('twostep', new Rng(n), 1).ills) seen.add(f); expect(seen.size).toBeGreaterThan(7); for (const f of petrol) expect(seen.has(f)).toBe(false);
    const car = run(build('twostep'), 14).strain; expect(car.ills.tyres).toBeGreaterThan(0); expect(car.heat).toBeLessThan(0.6); for (const f of petrol) expect(car.ills[f]).toBeUndefined();
  });
});
