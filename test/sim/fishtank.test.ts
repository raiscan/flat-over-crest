import { expect, test } from 'bun:test';
import { Hit, Surface, type SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { dt, fixture, gas, run } from './fixture';

const fire = { ...gas(0), aero: true };
const shots = (events: SimEvent[]) => events.filter(e => e.type === 'trick' && e.what === 'fire');

test('a tap turns the turret, a held button spends one fish, an early tap is kept', () => {
  const v = fixture().vehicle('fishtank'), c = v.state, events: SimEvent[] = [];
  v.setHeld(true); run(v, 60, fire, events);
  expect(c.s).toBeCloseTo(0); expect(shots(events)).toHaveLength(0);
  v.setHeld(false); v.step(dt, fire, events);
  expect(c.speed * 3.6).toBeWithin(25, 30); expect(c.angVel[0]).toBeGreaterThan(1);
  expect(c.shed![0]).toBeLessThan(.01); expect(c.shed![1]).toBeCloseTo(Math.PI);
  run(v, 165, fire, events); expect(shots(events)).toHaveLength(1);
  run(v, 1, gas(0)); run(v, 1, fire, events); expect(shots(events)).toHaveLength(2);
  run(v, 1, gas(0)); run(v, 1, fire, events); run(v, 146, gas(0), events);
  expect(shots(events)).toHaveLength(2); run(v, 4, gas(0), events); expect(shots(events)).toHaveLength(3);
  run(v, 310, gas(0), events); expect(c.shed![1]).toBe(0);
  v.place(0); run(v, 1, fire, events); run(v, 10, gas(0), events);
  expect(c.shed![1]).toBeWithin(.1, 3); expect(shots(events)).toHaveLength(3);
  run(v, 15, gas(0), events); expect(shots(events)).toHaveLength(4);
});

test('braking at the press points the gun forward, even if the brake has come off by the time it fires', () => {
  const v = fixture().vehicle('fishtank'), c = v.state, events: SimEvent[] = [];
  v.place(10, 0, true, 17);
  run(v, 1, fire, events); run(v, 40, gas(), events);
  run(v, 1, { ...fire, brake: 1 }, events); run(v, 128, gas(), events);
  const speed = c.speed; run(v, 8, gas(), events);
  expect(shots(events)).toHaveLength(2); expect(c.speed).toBeLessThan(speed - 6); expect(c.shed![1]).toBe(0);
  v.place(0); run(v, 1, { ...fire, brake: 1 }); expect(Math.abs(c.speed)).toBeLessThan(.1);
});

test('the gun works off the ground and a reset empties the queue', () => {
  const v = fixture(Surface.Gravel, s => s < 4 ? 0 : -4).vehicle('fishtank'), events: SimEvent[] = [];
  v.place(0, 0, true, 20); run(v, 1, fire, events); run(v, 21, gas(0), events);
  expect(v.state.airTime).toBeGreaterThan(0);
  const speed = v.state.speed; run(v, 3, gas(0), events); expect(v.state.speed).toBeGreaterThan(speed + 6);
  run(v, 1, fire, events); v.place(0); run(v, 180, gas(0), events); expect(shots(events)).toHaveLength(1);
});

test('a pivot winds the belts in opposite directions, reversing winds both backwards', () => {
  const v = fixture().vehicle('fishtank'), c = v.state;
  run(v, 75, gas(0, -1)); expect(c.angVel[1]).toBeGreaterThan(1);
  expect(Math.hypot(c.pos[0], c.pos[2])).toBeLessThan(.1);
  expect(c.wheels[0].spin).toBeLessThan(-2); expect(c.wheels[1].spin).toBeGreaterThan(2);
  v.place(0); run(v, 120, gas(0, 0, 1)); expect(c.speed).toBeLessThan(-3); expect(c.wheels[1].spin).toBeLessThan(-2);
});

test('a row of straw bales barely slows it, a tree still stops it', () => {
  const f = fixture(), events: SimEvent[] = [];
  f.stage.colliders.circles = new Float32Array([0,-5,.6,1,Hit.Bale, 0,-7,.6,1,Hit.Bale, 0,-9,.6,1,Hit.Bale, 0,-16,.4,4,Hit.Tree]);
  const v = f.vehicle('fishtank'); v.place(0, 0, true, 20); run(v, 26, gas(0), events);
  expect(events.filter(e => e.type === 'impact' && e.kind === Hit.Bale)).toHaveLength(3); expect(v.state.speed).toBeGreaterThan(17);
  run(v, 60, gas(), events); expect(v.state.s).toBeLessThan(14); expect(v.state.speed).toBeLessThan(1);
});

test('the wind takes just the fence at the right end and leaves a clear way through it', () => {
  const f = fixture(), events: SimEvent[] = [];
  f.stage.colliders.segments = new Float32Array([-2, 4, 2, 4, .06, .8, Hit.Fence, -2, -4, 2, -4, .06, .8, Hit.Fence]);
  const v = f.vehicle('fishtank');
  v.place(0); run(v, 30, fire, events);
  const hits = () => events.filter((e): e is Extract<SimEvent, { type: 'impact' }> => e.type === 'impact' && e.kind === Hit.Fence);
  expect(hits()).toHaveLength(1); expect(hits()[0].pos[2]).toBeCloseTo(4);
  run(v, 1, gas(0)); events.length = 0; v.place(0); run(v, 1, { ...fire, brake: 1 }, events);
  expect(hits()).toHaveLength(1); expect(hits()[0].pos[2]).toBeCloseTo(-4);
  run(v, 150, gas(), events); expect(v.state.s).toBeGreaterThan(8); expect(hits()).toHaveLength(1);
});

test('a sofa rides up the sloping nose and the tank carries on', () => {
  const f = fixture(), tank = f.vehicle('fishtank'), sofa = f.vehicle('potato'), events: SimEvent[] = [];
  tank.place(0, 0, true, 22); sofa.place(7);
  let flight = 0;
  for (let i = 0; i < 48; i++) {
    tank.meet(sofa.state, 'potato', dt, 0, sofa.mass); sofa.meet(tank.state, 'fishtank', dt, 0, tank.mass);
    tank.step(dt, gas(), events); sofa.step(dt, gas(0), events);
    flight = Math.max(flight, sofa.state.airTime);
  }
  expect(flight).toBeGreaterThan(.2); expect(sofa.state.speed).toBeGreaterThan(16); expect(tank.state.speed).toBeGreaterThan(18);
  run(sofa, 100, gas(0)); expect(sofa.state.airTime).toBe(0); expect(sofa.state.upsideDown).toBe(false);
});

test('spinning its belts in deep snow it still climbs, with nobody to ease the throttle', () => {
  const v = fixture(Surface.DeepSnow, s => s * .06).vehicle('fishtank');
  v.setAids(LEVELS.off); run(v, 600, gas());
  expect(v.state.speed).toBeGreaterThan(8);
  // and with the pedals up it still comes to rest on the slope of a road, and stays
  const w = fixture(Surface.Gravel, s => s * .06).vehicle('fishtank'); w.setAids(LEVELS.off); w.place(0, 0, true, 3); run(w, 240, gas(0)); expect(Math.abs(w.state.speed)).toBeLessThan(.3);
});

test('after a sideways knock on sand the tracks catch again when the driver corrects', () => {
  const v = fixture(Surface.Sand).vehicle('fishtank'), c = v.state;
  v.place(0, 0, true, 21); run(v, 24, { ...gas(.8, -.12), aero: true });
  // A bump in the flank just as the front of the tank comes up.
  c.vel[0] += 5;
  run(v, 18, gas(0, -1, .55)); run(v, 24, gas(.75, 1)); run(v, 102, gas(.7));
  const [x, y, z, w] = c.quat;
  const across = c.vel[0] * (1 - 2 * (y*y + z*z)) + c.vel[1] * 2 * (x*y + w*z) + c.vel[2] * 2 * (x*z - w*y);
  expect(Math.abs(across)).toBeLessThan(.3); expect(c.speed).toBeGreaterThan(20);
});

test('with the car steering along the gun pushes no harder than the next bend allows, and as hard as ever on the straight', () => {
  const gain = (help: 'strong' | 'full', bend: number) => {
    const v = fixture(Surface.Gravel, () => 0, s => (s > 45 ? bend : 0)).vehicle('fishtank'), c = v.state, events: SimEvent[] = []; v.setAids(LEVELS[help]); v.place(0, 0, true, 12);
    while (!shots(events).length) { const before = c.speed; v.step(dt, fire, events); if (shots(events).length) return c.speed - before; } return 0;
  };
  expect(gain('full', 0)).toBeCloseTo(gain('strong', 0), 1); expect(gain('strong', .04)).toBeCloseTo(gain('strong', 0), 1);
  expect(gain('full', .04)).toBeWithin(1.5, gain('strong', .04) * .5);
});
