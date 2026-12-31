import { expect, test } from 'bun:test';
import { CARS, type CarId, type Controls, type SimEvent, type Vehicle } from '../../src/contracts';
import { Duel } from '../../src/game/duel';
import { writePose } from '../../src/net/wire';
import { TEAM, tuningFor } from '../../src/sim/tuning';
import { fixture, gas } from './fixture';

const TICK = 1/120;

/** Two computers, each driving one car, each told where the other one is `late` ticks after it happened. */
function duel(kinds: [CarId, CarId], place: [[number, number], [number, number]], late = 0) {
  const world = fixture(), cars = kinds.map(id => world.vehicle(id)) as [Vehicle, Vehicle], events: [SimEvent[], SimEvent[]] = [[], []];
  cars.forEach((car, i) => car.place(...place[i]));
  const past: string[][] = [[], []];
  return {
    cars, events,
    run(ticks: number, a: Controls, b: Controls, each?: () => void) {
      for (let n = 0; n < ticks; n++) {
        cars.forEach((car, i) => { past[i].push(JSON.stringify(car.state)); });
        const seen = [0, 1].map(i => JSON.parse(past[i][Math.max(0, past[i].length-1-late)]));
        // like Rival does it: carried forward by its own speed to the present
        for (const s of seen) for (let k = 0; k < 3; k++) s.pos[k] += s.vel[k]*late*TICK;
        cars[0].meet(seen[1], kinds[1], late*TICK); cars[1].meet(seen[0], kinds[0], late*TICK);
        cars[0].step(TICK, a, events[0]); cars[1].step(TICK, b, events[1]);
        each?.();
      }
    },
  };
}
const gap = (cars: [Vehicle, Vehicle]) => Math.hypot(cars[0].state.pos[0]-cars[1].state.pos[0], cars[0].state.pos[2]-cars[1].state.pos[2]);
const hits = (events: SimEvent[]) => events.filter(e => e.type === 'impact').length;

test('nobody there: driving alone is exactly what it was', () => {
  const world = fixture(), a = world.vehicle(), b = world.vehicle(), none: SimEvent[] = [];
  for (let i = 0; i < 600; i++) { b.meet(null); a.step(TICK, gas(1,.1), none); b.step(TICK, gas(1,.1), none); }
  expect(b.state).toEqual(a.state);
  // far away counts for nothing either
  const far = duel(['vesper','vesper'], [[0,0],[300,0]]), alone = world.vehicle();
  alone.place(0,0); far.run(300, gas(), gas(0)); for (let i = 0; i < 300; i++) alone.step(TICK, gas(), none);
  expect(far.cars[0].state.s).toBeCloseTo(alone.state.s, 9);
});

test('side by side on the start line nobody touches, whatever the two cars', () => {
  for (const a of CARS) for (const b of CARS) {
    const d = duel([a,b], [[0,-1.55],[0,1.55]]);
    d.run(120, gas(0), gas(0));
    expect(hits(d.events[0])+hits(d.events[1])).toBe(0);
    expect(gap(d.cars)).toBeCloseTo(3.1, 1);
  }
});

for (const late of [0, 6]) test(`driving into the back of a standing car moves it on and stops short of going through it (${late*8} ms late)`, () => {
  const d = duel(['vesper','trophee'], [[0,0],[30,0]], late); let closest = 99, before = 0;
  d.run(420, gas(), gas(0), () => { const g = gap(d.cars); if (g > closest && !before) before = 1; closest = Math.min(closest, g); });
  expect(hits(d.events[0])).toBeGreaterThan(0); expect(hits(d.events[1])).toBeGreaterThan(0);
  expect(closest).toBeGreaterThan(late ? 2.4 : 3.2);          // a car is about four metres long
  expect(d.cars[1].state.s).toBeGreaterThan(31);              // it was shoved
  expect(d.cars[0].state.s).toBeLessThan(d.cars[1].state.s);  // and nobody drove through anybody
});

for (const late of [0, 6]) test(`leaning on each other at speed: apart again, both still driving (${late*8} ms late)`, () => {
  const d = duel(['vesper','vesper'], [[0,-1.3],[0,1.3]], late); let closest = 99;
  d.run(300, gas(), gas());
  const v = d.cars.map(c => c.state.speed);
  d.run(240, gas(1,.25), gas(1,-.25), () => { closest = Math.min(closest, gap(d.cars)); });
  expect(hits(d.events[0])).toBeGreaterThan(0); expect(hits(d.events[1])).toBeGreaterThan(0);
  expect(closest).toBeGreaterThan(1.2);
  d.cars.forEach((c, i) => { expect(c.state.speed).toBeGreaterThan(v[i]*.9); expect(Number.isFinite(c.state.pos[1])).toBe(true); });
  expect(d.cars[0].state.d).toBeLessThan(d.cars[1].state.d);  // each on its own side
});

test('one bump is shared: what one gains the other loses', () => {
  const d = duel(['vesper','vesper'], [[0,0],[12,0]]);
  let a = 0, b = 0;
  for (let n = 0; n < 300 && !hits(d.events[0]); n++) { a = d.cars[0].state.vel[2]; b = d.cars[1].state.vel[2]; d.run(1, gas(), gas(0)); }
  const lost = d.cars[0].state.vel[2]-a, won = b-d.cars[1].state.vel[2];
  expect(lost).toBeGreaterThan(3); expect(won/lost).toBeWithin(.8,1.25);
});

test('two cars put down in the same place slide apart instead of being thrown', () => {
  const d = duel(['dorata','vesper'], [[50,0],[50,.05]]); let fastest = 0;
  d.run(240, gas(0), gas(0), () => { fastest = Math.max(fastest, ...d.cars.map(c => Math.hypot(...c.state.vel))); });
  expect(gap(d.cars)).toBeGreaterThan(1.5); expect(fastest).toBeLessThan(3);
});

test('one car flying over the other does not touch it', () => {
  const world = fixture(), a = world.vehicle(), b = world.vehicle(), events: SimEvent[] = [];
  a.place(20,0); b.place(20,0); const high = JSON.parse(JSON.stringify(b.state)); high.pos[1] += 1.6;
  for (let i = 0; i < 60; i++) { a.meet(high); a.step(TICK, gas(0), events); }
  expect(hits(events)).toBe(0); expect(a.state.d).toBeCloseTo(0, 3);
});

/** The same two computers with everything the game has in between: poses sixty times a second, `delay` ms on the way, blended and carried forward. */
function wired(kinds: [CarId, CarId], delay: number, phase = 0) {
  const cars = kinds.map(id => fixture().vehicle(id)) as [Vehicle, Vehicle], events: [SimEvent[], SimEvent[]] = [[], []];
  const duels = kinds.map(() => { const d = new Duel({ start() {}, off() {}, changed() {} }, { home: { look() {}, host() {}, knock: () => Promise.reject(new Error('nobody')) }, exchange: { call() { throw new Error('nobody'); }, answer: () => Promise.reject(new Error('nobody')) }, build: '', time: () => 0 }); d.rival.clear(1500); return d; }), way: { at: number; to: number; bytes: ArrayBuffer }[] = [];
  let frame = 60, sent = 0, ticks = [120, 120];
  return {
    cars, events, duels,
    run(seconds: number, a: Controls, b: Controls, each?: (time: number) => void) {
      for (const end = frame+Math.round(seconds*60); frame < end; frame++) for (const i of [0, 1]) {
        // the pictures of the two do not come at the same moment
        const stamp = frame*1000/60+i*phase, car = cars[i], late = stamp/1000-ticks[i]*TICK;
        for (let k = 0; k < way.length; k++) if (way[k].to === i && way[k].at <= stamp) duels[i].rival.take(way.splice(k--, 1)[0].bytes, 1, 0);
        duels[i].update(stamp-TICK*1000, () => 0); car.meet(duels[i].body(late-TICK), kinds[1-i], duels[i].lag);
        let acc = late; for (; acc >= TICK-1e-9; acc -= TICK) { car.step(TICK, i ? b : a, events[i]); ticks[i]++; }
        way.push({ at: stamp+delay, to: 1-i, bytes: writePose({ at: stamp-acc*1000, race: 1, signals: 0, jump: 0, no: sent++ }, car.state) });
        if (i) each?.(stamp/1000);
      }
    },
  };
}
const ahead = (car: Vehicle) => -car.state.vel[2];

for (const [delay, phase] of [[0,0], [3,8], [15,5], [40,8], [90,3]]) test(`a nudge from behind is shared, not swapped (${delay} ms on the way)`, () => {
  const d = wired(['vesper','vesper'], delay, phase); d.cars[0].place(0,0); d.cars[1].place(400,0);
  d.run(5.2, gas(), gas(0)); expect(ahead(d.cars[0])).toBeGreaterThan(20); d.cars[1].place(d.cars[0].state.s+14, 0); const before = ahead(d.cars[0]);
  d.run(1.1, gas(0), gas(0)); const a = ahead(d.cars[0])/before, b = ahead(d.cars[1])/before;
  expect(a).toBeWithin(.3,.5); expect(b).toBeWithin(.4,.6); expect(a+b).toBeWithin(.8,1.05); expect(gap(d.cars)).toBeGreaterThan(4); expect(hits(d.events[0])).toBe(1);
});

for (const [delay, phase] of [[0,0], [15,5], [60,8]]) test(`pushing somebody along is a steady push (${delay} ms on the way)`, () => {
  const d = wired(['vesper','tarn'], delay, phase); d.cars[0].place(0,0); d.cars[1].place(4.6,.1); let closest = 99, jerk = 0, was = 0;
  d.run(4.3, gas(), gas(0), time => { closest = Math.min(closest, gap(d.cars)); const v = ahead(d.cars[0]); if (time > 2) jerk = Math.max(jerk, Math.abs(v-was)); was = v; });
  expect(closest).toBeGreaterThan(delay < 50 ? 3.9 : 3.6); /* on a bad line the bumpers sink in a little */ expect(jerk).toBeLessThan(.6); expect(ahead(d.cars[0])).toBeGreaterThan(6); expect(ahead(d.cars[1])).toBeGreaterThan(6);
});

test('a knock goes by what the two cars weigh as they were built, not by what cars of their kind weigh', () => {
  const world = fixture(), kinds: [CarId, CarId] = ['trophee', 'cricket'], knock = (real: boolean) => {
    const tunings = kinds.map(id => tuningFor(id, TEAM, real)), [a, b] = kinds.map((id, i) => world.vehicle(id, tunings[i])); a.place(0, 0, false, 12); b.place(5.5, 0); const events: SimEvent[] = [];
    for (let i = 0; i < 120; i++) {
      const was = [a.state.speed, b.state.speed]; a.meet(b.state, kinds[1], 0, 0, b.mass); b.meet(a.state, kinds[0], 0, 0, a.mass); a.step(TICK, gas(0), events); b.step(TICK, gas(0), []);
      if (hits(events)) return { won: (b.state.speed-was[1])/(was[0]-a.state.speed), heavier: tunings[0].chassis.mass/tunings[1].chassis.mass };
    }
    throw new Error('they never met');
  };
  const stock = knock(false), real = knock(true); console.log({ stock, real });
  expect(real.heavier).toBeGreaterThan(stock.heavier*1.2); for (const k of [stock, real]) expect(Math.abs(k.won/k.heavier-1)).toBeLessThan(.08);
});
