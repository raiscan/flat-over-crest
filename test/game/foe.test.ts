import { expect, test } from 'bun:test';
import { FOES } from '../../src/shared/foes.ts';
import { FoeDriver, LANE, mercyFor, NEWS, paceFor } from '../../src/game/foe.ts';
import { testStage } from '../../src/game/teststage.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { createGround } from '../../src/stage/ground.ts';
import type { Controls, SimEvent } from '../../src/contracts.ts';

const STEP = 1 / 120, stage = testStage(), ground = createGround(stage), L = stage.road.length;
const nothing: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
/** two on the road until both are home; `hand` drives the player's car */
function race(pace: number, mercy: number, hand: (bot: ReturnType<typeof createBot>, car: any, t: number) => Controls, who = FOES[0]!) {
  const me = createVehicle(stage, ground, 'vesper'), bot = createBot(stage, 0.8), foe = new FoeDriver(who, stage, ground, pace, mercy), events: SimEvent[] = []; me.setAutoGears(true); me.place(0, -LANE); me.setHeld(true);
  for (let i = 0; i < 60; i++) { me.meet(foe.car, who.car, NEWS); foe.step(STEP, me.state, 'vesper'); me.step(STEP, nothing, events); }
  me.setHeld(false); foe.go(); let home: number | null = null, lead = 0, most = 0, least = 0, wide = 0, changes = 0, front = 0, honks = 0, t = 0;
  for (let n = 1; n < 120 * 400 && (home === null || foe.time === null); n++) {
    t = n * STEP; me.meet(foe.car, who.car, NEWS); const was = me.state.s; foe.step(STEP, me.state, 'vesper'); me.step(STEP, home === null ? hand(bot, me.state, t) : { ...nothing, brake: 0.3 }, events);
    if (home === null && me.state.s >= L) { home = t - STEP + STEP * (L - was) / (me.state.s - was); lead = foe.lead(home); }
    const gap = foe.car.s - me.state.s; if (home === null) { most = Math.max(most, gap); least = Math.min(least, gap); if (Math.abs(gap) > 6 && Math.sign(gap) !== front) { changes++; front = Math.sign(gap); } }
    const i = Math.min(stage.road.count - 1, Math.max(0, Math.round(foe.car.s - stage.road.s0))); wide = Math.max(wide, foe.car.d - stage.road.halfR[i]!, -foe.car.d - stage.road.halfL[i]!); if (n % 2 === 0) honks += Number(foe.show(0.5, false).horn);
  }
  return { home, foe: foe.time, lead, most, least, wide, changes, honks, bumps: events.filter(e => e.type === 'impact' && e.kind === -1).length };
}

test('it is company for a slow driver and for a quick one', () => {
  for (const pace of [0.55, 0.7, 0.9]) {
    const r = race(pace, 1, (bot, car) => bot.control(car, STEP, pace)); console.log(pace, r);
    expect(r.home).not.toBeNull(); expect(r.foe).not.toBeNull(); expect(r.most).toBeLessThan(90); expect(r.least).toBeGreaterThan(-90); expect(Math.abs(r.foe! - r.home!)).toBeLessThan(9); expect(r.wide).toBeLessThan(0.3);
  }
}, 60000);

test('it waits for somebody who stands still, and is quicker when it lies behind', () => {
  const r = race(0.7, 1, (bot, car, t) => (t > 15 && t < 40 ? { ...nothing, brake: car.speed > 1 ? 1 : 0, handbrake: 1 } : bot.control(car, STEP, 0.7))); console.log('stands', r); expect(r.home).not.toBeNull(); expect(r.most).toBeLessThan(420);
  const q = race(0.7, 1, (bot, car) => bot.control(car, STEP, 1)); console.log('quick', q); expect(q.home!).toBeLessThan(q.foe!);
}, 60000);

test('it gets past somebody who blocks the road, and says so first', () => {
  const r = race(0.8, 1, (bot, car, t) => (t > 12 && t < 60 ? { ...bot.control(car, STEP, 0.7), throttle: car.speed < 1.5 ? 0.3 : 0, brake: car.speed > 2 ? 0.6 : 0 } : bot.control(car, STEP, 0.7)), FOES[2]!); console.log('blocks', r); expect(r.foe).not.toBeNull(); expect(r.changes).toBeGreaterThan(0);
}, 60000);

test('nose to tail behind somebody who has parked in the middle of a narrow road it backs up a little and drives around', () => {
  const lane = testStage(); lane.road.halfL.fill(2.6); lane.road.halfR.fill(2.6); const there = createGround(lane), me = createVehicle(lane, there, 'vesper'), foe = new FoeDriver(FOES[0]!, lane, there, 0.8, 1), events: SimEvent[] = [];
  me.setAutoGears(true); me.place(150, 0); me.setHeld(true); foe.go(); let came = 0, past = 0, wide = 0;
  for (let n = 1; n < 120 * 60 && !past; n++) { me.meet(foe.car, 'vesper', NEWS); foe.step(STEP, me.state, 'vesper'); me.step(STEP, nothing, events); if (!came && foe.car.s > 135) came = n * STEP; if (foe.car.s > 156) past = n * STEP; wide = Math.max(wide, Math.abs(foe.car.d) - 2.6); }
  expect(past - came).toBeWithin(4, 15); expect(wide).toBeLessThan(0.6); expect(events.filter(e => e.type === 'impact' && e.speed > 1).length).toBe(0);
});

test('its film has no jumps but where somebody skips, and ends where it has parked', () => {
  const foe = new FoeDriver(FOES[0]!, stage, ground, 0.9, 1), me = createVehicle(stage, ground, 'vesper'); me.place(20, -LANE); me.setHeld(true); foe.go(); let n = 0; for (; foe.time === null && n < 120 * 200; n++) foe.step(STEP, me.state, 'vesper');
  for (let i = 0; i < 120 * 10; i++) foe.step(STEP, me.state, 'vesper'); const long = foe.tape.count; for (let i = 0; i < 120 * 60; i++) foe.step(STEP, me.state, 'vesper'); expect(foe.tape.count).toBe(long); // the parked car needs no more of it
  const look = (t: number) => { const f = foe.film(t, false)!; return { jumped: f.jumped, events: f.events.length, s: f.car.s }; }; expect(look(1).jumped).toBe(true); expect(look(1.1).jumped).toBe(false); let heard = 0; for (let t = 1.1; t < 12; t += 1 / 30) heard = Math.max(heard, look(t).events);
  const far = look(24); expect(far.jumped).toBe(true); expect(far.events).toBe(0); expect(look(24.05).jumped).toBe(false); expect(look(900).s).toBeGreaterThan(L); expect(heard).toBeLessThan(6);
});

test('for money it waits for nobody and catches up with nobody', () => {
  const time = (s: number, steady: boolean) => { const foe = new FoeDriver(FOES[0]!, stage, ground, 0.8, 0, false, 0, null, steady), me = { ...foe.car, s }; foe.go(); for (let n = 0; foe.time === null && n < 120 * 400; n++) foe.step(STEP, me, 'vesper'); return foe.time!; };
  expect(time(-400, true)).toBeCloseTo(time(L + 400, true), 5); expect(time(-400, false)).toBeGreaterThan(time(L + 400, false) * 1.2);
}, 60000);

test('its speed comes from what one can do', () => {
  expect(paceFor(100, 100, 'full')).toBe(0.98); expect(paceFor(100, 200, 'off')).toBeCloseTo(0.49); expect(paceFor(100, null, 'full')).toBeLessThan(paceFor(100, null, 'light')); expect(paceFor(100, 900, 'full')).toBe(0.45);
});

test('whoever loses has it easier the next time, whoever keeps winning harder', () => {
  expect([-9, -6, -2, -1, 0, 1, 3, 9].map(n => mercyFor('off', n) + 0)).toEqual([-3, -3, -1, 0, 0, 1, 3, 5]); expect(mercyFor('strong', 0)).toBe(1); expect(mercyFor('medium', 0)).toBe(0);
  // somebody who is as quick every time: beaten by a hard rival, not by a kind one, and it is close with both
  const slow = (mercy: number) => race(0.8, mercy, (bot, car) => bot.control(car, STEP, 0.72)), hard = slow(-2), kind = slow(4); console.log('hard', hard, 'kind', kind);
  expect(hard.foe!).toBeLessThan(hard.home!); expect(kind.home!).toBeLessThan(kind.foe!); for (const r of [hard, kind]) expect(Math.abs(r.foe! - r.home!)).toBeLessThan(9);
}, 60000);

test('a bump is honest: the one behind loses what the one in front gains, and nobody is thrown off', () => {
  const a = createVehicle(stage, ground, 'vesper'), b = createVehicle(stage, ground, 'tarn'), events: SimEvent[] = []; for (const [v, s] of [[a, 6], [b, 14]] as const) { v.setAutoGears(true); v.place(s, 0); }
  const go: Controls = { ...nothing, throttle: 1 }; let touched = -1, before = [0, 0], after = [0, 0], apart = Infinity;
  for (let i = 0; i < 240; i++) {
    a.meet(b.state, 'tarn', NEWS); b.meet(a.state, 'vesper', NEWS); const was = [a.state.speed, b.state.speed]; a.step(STEP, go, events); b.step(STEP, nothing, events);
    if (touched < 0 && events.some(e => e.type === 'impact')) { touched = i; before = was; } if (touched >= 0 && i === touched + 6) after = [a.state.speed, b.state.speed]; apart = Math.min(apart, b.state.s - a.state.s);
  }
  console.log({ touched, before, after, apart }); expect(touched).toBeGreaterThan(0); const lost = before[0]! - after[0]!, won = after[1]! - before[1]!; expect(won).toBeGreaterThan(0.3 * (before[0]! - before[1]!)); expect(won).toBeLessThan(0.9 * (before[0]! - before[1]!)); expect(Math.abs(lost - won)).toBeLessThan(0.35 * (before[0]! - before[1]!)); expect(apart).toBeGreaterThan(3.6);
});
