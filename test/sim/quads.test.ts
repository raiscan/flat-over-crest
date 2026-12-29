import { makeEngineModel, engineVoices } from '../../src/audio/engine-model';
import { actOf } from '../../src/gfx/shed';
import { tuningFor } from '../../src/sim/tuning';
import { expect, test } from 'bun:test';
import { Hit, Surface, type SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { QUADS, type Quad } from '../../src/shared/quads';
import { referenceTime } from '../../src/sim';
import { fixture, gas, dt, run, winding } from './fixture';
import { jump, slipAngle } from './measure';

test('a handbrake cannot send drive to the front of a solid rear axle quad', () => {
  for (const id of ['candles', 'buspass'] as const) {
    const v = fixture(Surface.Tarmac).vehicle(id);
    v.setAids(LEVELS.off);
    run(v, 60, gas(1, 0, 0, 1));
    for (const w of v.state.wheels) expect(Math.abs(w.spinRate), id).toBeLessThan(.1);
    run(v, 45, gas());
    expect(v.state.speed, id).toBeGreaterThan(1);
  }
});

test('Fetch takes the outside of the slide, passes the nose and comes back with a stick', () => {
  const trip = (slide: number, bridge = false, wall = false) => {
    const f = fixture(bridge ? Surface.Wood : Surface.Gravel);
    if (wall) f.stage.colliders.segments = new Float32Array([1.7, -20, 1.7, 20, .12, 2, Hit.Wall]);
    const v = f.vehicle('collie'), car = v.state, a = actOf('collie')!;
    const pose = (name: string) => a.pose(name, [0, 0, 0, 1], [0, 0, 0]);
    const look = (time: number, ghost = false) => {
      a.update({ car, ground: ghost ? null : f.ground, parked: false, inside: false, dt: 0, time, push: [0, 0, 0], events: [] });
      return [...pose('dog')!.at];
    };
    car.vel[0] = slide;
    const rack = look(0);
    run(v, 61, { ...gas(0), aero: true });
    const out = look(1);
    expect(out[0] * Math.sign(slide)).toBeGreaterThan(1);
    expect(out[1]).toBeLessThan(.18);
    expect(look(91, true)[0]).toBe(out[0]);
    run(v, 60, gas(0));
    expect(look(2)[2]).toBeLessThan(-1.4);
    run(v, 60, gas(0));
    expect(look(3)[0] * Math.sign(slide)).toBeLessThan(-1);
    const stick = pose('dog_stick')!.at, nose = pose('dog_head')!.at;
    expect(Math.hypot(stick[0] - nose[0], stick[1] - nose[1], stick[2] - nose[2])).toBeCloseTo(.19, 2);
    const onTape = structuredClone(car.shed!), legs = structuredClone(pose('dog_front')?.q);
    expect(legs).toBeTruthy();
    run(v, 60, gas(0));
    expect(look(4)).toEqual(rack); expect(pose('dog_stick')!.at[1]).toBeCloseTo(1.028);
    car.shed = onTape; look(15);
    expect(pose('dog_front')?.q).toEqual(legs);
    car.shed![1] = .35; expect(look(16)).toEqual(rack);
    v.place(0, 0, false); expect(look(17)).toEqual(rack);
    return Math.abs(out[0]);
  };
  const open = trip(1);
  expect(trip(-1)).toBeCloseTo(open, 3);
  expect(trip(1, true)).toBeLessThan(open - .25);
  expect(trip(1, false, true)).toBeLessThan(open - .25);
});

test('the solid back axle spins both wheels together as the rider hangs off to the inside', () => {
  const slide = (pedal: number) => {
    const v = fixture().vehicle('candles'), c = v.state, [, , left, right] = c.wheels;
    v.place(0, 0, true, 17); v.setAids(LEVELS.off);
    run(v, 68, gas(pedal, .65));
    expect(left.spinRate).toBe(right.spinRate); expect(left.spin).toBe(right.spin);
    return { hang: c.shed![2], angle: Math.abs(slipAngle(c)), away: c.shed![1] };
  };
  const loose = slide(.8); expect(loose.away).toBe(0); expect(loose.hang).toBeGreaterThan(.2);
  expect(loose.angle).toBeGreaterThan(25); expect(slide(1).angle).toBeLessThan(loose.angle);
  const over = jump(undefined, 'candles'); expect(over.airtime).toBeGreaterThan(.75); expect(over.upright).toBe(true);
});

test('too much lock on tar lifts the inside wheels, then the rider gets back on', () => {
  for (const level of ['off', 'strong', 'full'] as const) {
    const v = fixture(Surface.Tarmac).vehicle('candles'), events: SimEvent[] = [];
    v.place(0, 0, true, 18); v.setAids(LEVELS[level]);
    let lifts = 0;
    for (let i = 0; i < 105; i++) {
      v.step(dt, gas(.17, .8), events);
      if (v.state.wheels.some(w => !w.contact)) lifts++;
    }
    expect(lifts > 0).toBe(level === 'off');
    run(v, 100, gas(.3), events);
    expect(events.flatMap(e => e.type === 'trick' ? [e.what] : [])).toEqual(level === 'off' ? ['fall', 'mount'] : []);
  }
});

for (const id of Object.keys(QUADS) as Quad[]) test(id + ' goes round the bends with the robot or just the throttle', () => {
  for (const surface of [Surface.Gravel, Surface.Tarmac, Surface.Snow, Surface.Sand]) {
    const { stage, ground } = fixture(surface, undefined, winding, 600);
    expect(referenceTime(stage, ground, 1, id)).toBeLessThan(90);
    const v = fixture(surface, undefined, winding, 600).vehicle(id), events: SimEvent[] = [];
    v.setAids(LEVELS.full);
    for (let i = 0; i < 5400 && v.state.s < 600; i++) v.step(dt, gas(), events);
    expect(v.state.s).toBeGreaterThanOrEqual(600); expect(v.state.shed![1]).toBe(0);
  }
});

test('the six turns three firing strokes per revolution and puts its power through both ends', () => {
  const { drive } = tuningFor('six');
  expect(drive.limit).toBe(14000); expect(drive.rearShare).toBeWithin(.55, .7);
  expect(drive.torque[13] * 13000 * Math.PI / 30000).toBeWithin(200, 203);
  const v = fixture().vehicle('six'); v.setHeld(true); run(v, 72, gas());
  expect(v.state.rpm).toBeWithin(13500, 14001);
  const model = makeEngineModel(24000, engineVoices.six), pipe = new Float32Array(24000);
  model.render(pipe, new Float32Array(pipe.length), 14000, 1, 0, 0, false, 1);
  const note = (hz: number) => {
    let a = 0, b = 0;
    for (let i = 12000; i < pipe.length; i++) { const x = i * Math.PI * hz / 12000; a += pipe[i] * Math.sin(x); b += pipe[i] * Math.cos(x); }
    return Math.hypot(a, b);
  };
  expect(note(700)).toBeGreaterThan(10 * Math.max(note(680), note(720)));
});

test('each rocker follows a step under the middle left wheel until it hits its stop', () => {
  for (const step of [.112, .25, .29]) {
    const f = fixture(Surface.Gravel, (s, x) => x < 0 && Math.abs(s + .615) < .1 ? step : 0), car = f.vehicle('six').state;
    const a = actOf('six')!;
    a.update({ car, ground: f.ground, parked: false, inside: false, dt, time: 0, push: [0, 0, 0], events: [] });
    const rise = (wheel: string) => a.pose('wheel_' + wheel, [0, 0, 0, 1], [0, 0, 0])!.at[1];
    const pivot = car.wheels[2].travel;
    expect(pivot).toBeCloseTo(Math.max(step / 2, step - .14), 2);
    expect(rise('ML') - rise('RL')).toBeCloseTo(Math.min(step, .28), 3);
    expect((rise('ML') + rise('RL')) / 2).toBeCloseTo(pivot, 4);
    expect(rise('MR') - rise('RR')).toBeCloseTo(0, 3);
  }
});

test('both axles lock for the climb in deep snow', () => {
  const climb = fixture(Surface.DeepSnow, s => .28 * s), v = climb.vehicle('bog');
  run(v, 90, gas(1, .34));
  const [l, r, a, b] = v.state.wheels;
  expect(l.spinRate).toBe(r.spinRate); expect(a.spinRate).toBe(b.spinRate);
  run(v, 210, gas());
  expect(v.state.s).toBeGreaterThan(21);
});

test('a whistle gathers up a skid after the handbrake comes off', () => {
  const skid = (aero: boolean) => {
    const v = fixture().vehicle('collie');
    v.place(0, 0, true, 15); run(v, 41, gas(.8, .59, 0, 1)); run(v, 30, { ...gas(.6), aero });
    return Math.abs(slipAngle(v.state));
  };
  expect(skid(true)).toBeLessThan(.5 * skid(false));
});

test('one notch past Hare needs the throttle and a fresh press', () => {
  const ride = (throttle: number, aero: boolean) => {
    const v = fixture().vehicle('buspass'), events: SimEvent[] = [];
    v.place(0, 0, true, 15); run(v, 75, { ...gas(throttle), aero }, events);
    const speed = v.state.speed;
    run(v, 200, { ...gas(throttle), aero }, events);
    expect(events.filter(e => e.type === 'trick' && e.what === 'hare')).toHaveLength(+aero);
    return speed;
  };
  expect(ride(0, true)).toBe(ride(0, false));
  expect(ride(1, true)).toBeGreaterThan(ride(1, false) + 3);
});

test('Four Candles can skim along on the back axle on dry tar and full help keeps the nose down', () => {
  const frontUp = (help: keyof typeof LEVELS) => {
    const v = fixture(Surface.Tarmac).vehicle('candles'), events: SimEvent[] = [];
    v.setAids(LEVELS[help]); let up = 0;
    for (let i = 0; i < 240; i++) {
      v.step(dt, gas(), events);
      const [l, r, a, b] = v.state.wheels;
      if (!l.contact && !r.contact && a.contact && b.contact) up++;
    }
    return up;
  };
  expect(frontUp('off')).toBeGreaterThan(90);
  expect(frontUp('full')).toBe(0);
});
