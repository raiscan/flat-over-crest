import { expect, test } from 'bun:test';
import { Hit, Surface, type SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { dt, fixture, gas, run } from './fixture';

test('one tyre in front, one chain at the back and a free wheel beside it', () => {
  const v = fixture().vehicle('sidekick'), [a,b,chair,bike] = v.state.wheels;
  expect([a.px,a.pz]).toEqual([b.px,b.pz]);
  expect(a.px).toBe(bike.px);
  expect(chair.px).toBeLessThan(0);
  expect(chair.pz).toBeLessThan(bike.pz);
  v.setAids(LEVELS.off); run(v,20,gas());
  expect(bike.spinRate).toBeGreaterThan(chair.spinRate+1);
  expect(v.state.angVel[1]).toBeGreaterThan(0);
  v.place(0,0,true,15); run(v,10,gas(0,0,.65));
  expect(v.state.angVel[1]).toBeLessThan(0);
});

test('a push asked for before the flag counts once, however long the button stays down', () => {
  const v = fixture(Surface.Tarmac).vehicle('sidekick'), events: SimEvent[] = [], hold = { ...gas(), aero: true };
  v.setAids(LEVELS.strong); v.setHeld(true); run(v,60,hold,events);
  expect(v.state.speed).toBe(0);
  v.setHeld(false); run(v,90,hold,events);
  expect(v.state.speed).toBeGreaterThan(21);
  run(v,210,hold,events);
  expect(events.filter(e => e.type === 'trick' && e.what === 'push')).toHaveLength(1);
  expect(v.state.shed![0]).toBe(1);
  run(v,1,gas()); run(v,1,hold,events);
  expect(events.filter(e => e.type === 'trick' && e.what === 'push')).toHaveLength(2);
  expect(v.state.shed![3]).toBeLessThan(0);
});

test('the runner cannot overrule the brakes at either speed', () => {
  for (const speed of [4,19]) {
    const stop = (aero: boolean) => {
      const v = fixture(Surface.Tarmac).vehicle('sidekick');
      v.setAids(LEVELS.strong); v.place(12,0,true,speed);
      run(v,44,{ ...gas(0,0,.25), aero });
      return v.state.speed;
    };
    expect(stop(true)).toBeCloseTo(stop(false),1);
  }
});

test('the chair flies in a left, the passenger goes across the saddle in a right', () => {
  const v = fixture(Surface.Tarmac).vehicle('sidekick'), c = v.state;
  v.setAids(LEVELS.strong);
  for (const side of [-1,1]) {
    v.place(0,0,true,18);
    run(v,48,gas(.25,side*.55));
    expect(c.wheels[2].contact).toBe(side > 0);
    expect(c.shed![1]*side).toBeLessThan(-.7);
    run(v,90,gas(.1));
    expect(c.upsideDown).toBeFalse();
    expect(c.wheels[2].contact).toBeTrue();
    expect(c.speed).toBeGreaterThan(8);
  }
});

test('after a hard knock they land in each other’s seats, ready to go again', () => {
  const f = fixture(), events: SimEvent[] = [];
  f.stage.colliders.circles = Float32Array.of(2,-10,.32,8,Hit.Tree);
  const v = f.vehicle('sidekick');
  v.place(0,1.6,true,20);
  run(v,120,gas(),events);
  expect(events.filter(e => e.type === 'trick').map(e => e.what)).toContain('mount');
  expect(v.state.shed![2]).toBeLessThanOrEqual(-1);
  expect(v.state.speed).toBeGreaterThan(3);
  expect(v.state.upsideDown).toBeFalse();
  v.place(0);
  expect(v.state.shed).toEqual([1,0,0,0]);
});

test('a glancing hit cannot hide a hard stop behind it', () => {
  for (const stop of [false,true]) {
    const f = fixture(), events: SimEvent[] = [];
    f.stage.colliders.circles = Float32Array.of(1.05,-9,.32,8,Hit.Tree, stop ? 0 : 9,-9.67,.32,8,Hit.Tree);
    const v = f.vehicle('sidekick');
    v.place(0,0,true,20); run(v,40,gas(),events);
    const hits = events.filter(e => e.type === 'impact');
    expect(hits).toHaveLength(1);
    expect(hits[0].speed).toBeLessThan(9);
    expect(events.some(e => e.type === 'trick' && e.what === 'fall')).toBe(stop);
  }
});

test('a tree interrupts the shove, even with the button held down', () => {
  const f = fixture(), events: SimEvent[] = [];
  f.stage.colliders.circles = Float32Array.of(2,-10,.32,8,Hit.Tree);
  const v = f.vehicle('sidekick');
  v.setAids(LEVELS.strong); v.place(0,1.6,true,20);
  run(v,150,{ ...gas(), aero:true },events);
  expect(events.filter(e => e.type === 'trick').map(e => e.what).filter(s => s === 'fall' || s === 'mount' || s === 'push')).toEqual(['push','fall','mount']);
  expect(v.state.shed![3]).toBe(0);
  expect(Math.abs(v.state.d)).toBeLessThan(.5);
  expect(v.state.speed).toBeGreaterThan(5);
});

test('stuck in snow up to the axle, the passenger gets off and pushes without being asked', () => {
  const pushes = (events: SimEvent[]) => events.filter(e => e.type === 'trick' && e.what === 'push').length;
  for (const surface of [Surface.DeepSnow,Surface.Forest]) for (const help of [LEVELS.full,LEVELS.off]) {
    const v = fixture(surface,s => s*.03).vehicle('sidekick'), events: SimEvent[] = [];
    v.setAids(help); run(v,900,gas(),events);
    expect(pushes(events)).toBeGreaterThan(0);
    expect(v.state.s).toBeGreaterThan(75);
  }
  // Not when it gets away by itself, nor when nobody wants to leave.
  for (const [surface,input] of [[Surface.Gravel,gas()],[Surface.Grass,gas()],[Surface.DeepSnow,gas(0)],[Surface.DeepSnow,gas(1,0,0,1)]] as const) {
    const v = fixture(surface).vehicle('sidekick'), events: SimEvent[] = [];
    v.setAids(LEVELS.strong); run(v,600,input,events);
    expect(pushes(events)).toBe(0);
  }
});

test('the start line costs no paper and each new page goes once', () => {
  const v = fixture().vehicle('sidekick'), events: SimEvent[] = [];
  v.place(-2,0,true,12); v.setAids(LEVELS.full);
  for (let i=0;i<1200 && v.state.s < 300;i++) v.step(dt,gas(),events);
  expect(v.state.s).toBeGreaterThanOrEqual(300);
  expect(events.filter(e => e.type === 'trick' && e.what === 'page')).toHaveLength(3);
});

test('the passenger leaves the cushion over a crest and settles after the outfit does', () => {
  const ramp = (s: number) => s < 10 ? 0 : s < 25 ? (s-10)**2/150 : Math.max(0,1.5-.3*(s-25));
  const v = fixture(Surface.Gravel,ramp).vehicle('sidekick'), c = v.state, events: SimEvent[] = [];
  v.place(0,0,true,20);
  let airborne = 0, after = 0;
  for (let i = 0; i < 300; i++) {
    v.step(dt,gas(.5),events);
    if (c.airTime) airborne = Math.max(airborne,c.shed![2]);
    else if (airborne) after = Math.max(after,c.shed![2]);
  }
  expect(airborne).toBeGreaterThan(.18);
  expect(after).toBeGreaterThan(.1);
  expect(c.shed![2]).toBe(0);
});
