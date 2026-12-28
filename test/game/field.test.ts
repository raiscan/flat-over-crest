import { beforeAll, expect, test } from 'bun:test';
import { Hit, type Controls, type Ground, type SimEvent, type StageData } from '../../src/contracts.ts';
import { Field, GRID, formOf, temperFor } from '../../src/game/field.ts';
import { NEWS } from '../../src/game/foe.ts';
import { fork, Laps } from '../../src/game/laps.ts';
import { heatOf, shorter } from '../../src/stage/circuit.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { FOES } from '../../src/shared/foes.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';

const STEP = 1 / 120, FOUR = FOES.slice(1, 5), still: Controls = { steer: 0, throttle: 0, brake: 0.4, handbrake: 0, shiftUp: false, shiftDown: false };
let stage: StageData, ground: Ground; beforeAll(async () => { stage = await generateStage(stageById('soggy-1')!); ground = createGround(stage); }, 60000);

/** a whole race of five; the player is driven at this share of the speed there is, and takes the longer way in the second lap */
function race(skill: number) {
  const field = new Field(FOUR, stage, ground, { pace: skill, wait: 0.6, spurt: 0.93, back: 0, grip: 1 }), me = createVehicle(stage, ground, 'vesper'), c = me.state, bot = createBot(stage, 0.92), side = createBot({ ...stage, road: stage.joker! }, 0.92), rules = new Laps(stage), { from, to } = fork(stage)!, L = stage.road.lap!, events: SimEvent[] = [];
  const step = (controls: Controls) => { field.drivers.forEach((f, i) => me.meet(f.car, f.who.car, NEWS, i)); field.step(STEP, c, 'vesper'); me.step(STEP, controls, events); }; me.setAutoGears(true); me.place(...(GRID[4] as [number, number])); me.setHeld(true);
  for (let i = 0; i < 60; i++) step(still); me.setHeld(false); field.go(); let t = 0, home = 0, wide = 0, stuck = 0, far = 0;
  while (t < 450 && (!home || field.drivers.some(f => f.time === null))) {
    const q = c.s % L, long = rules.lap === 2 && q > from - 45 && q < to + 8 || !!c.joker; step(home ? still : (long ? side : bot).control(c, STEP, skill)); t += STEP; rules.step(c); if (!home && c.s >= stage.road.length) home = t;
    for (const f of field.drivers) if (f.time === null) { wide = Math.max(wide, Math.abs(f.car.d)); if (t > 10 && f.car.speed < 2) stuck += STEP; if (!home && t > 20) far = Math.max(far, Math.abs(f.car.s - c.s)); }
  }
  return { field, home, wide, stuck, far, rules };
}

test('nobody stands on anybody on the grid, and all of them are on the road', () => {
  for (const [i, [s, d]] of GRID.entries()) { expect(Math.abs(d)).toBeLessThan(stage.road.halfR[90]! - 1); for (const [s2, d2] of GRID.slice(i + 1)) expect(Math.abs(s - s2) > 5 || Math.abs(d - d2) > 3).toBe(true); }
});

test('five cars get round four times: everybody takes the joker once, nobody gets stuck, and they stay near a slow driver and a quick one', () => {
  for (const skill of [0.55, 0.8]) {
    const { field, home, wide, stuck, far, rules } = race(skill); expect(home).toBeGreaterThan(0); expect(rules.jokers).toBeGreaterThan(0); // it drives in the middle and dodges nobody: it may be pushed onto the longer way once more
    for (const f of field.drivers) { expect(f.time).not.toBeNull(); expect(f.laps.jokers).toBeWithin(1, 3); /* now and then one is pushed into the lane once more */ expect(Math.abs(f.time! - home)).toBeLessThan(20); expect(f.ghost).toBe(f.time! - f.laps.penalty < home); /* whoever is home first is in nobody's way */ } expect(wide).toBeLessThan(6.5); expect(stuck).toBeLessThan(6); expect(far).toBeLessThan(170);
    const { place, table } = field.table('You', home); expect(table).toHaveLength(5); expect(table[place - 1]!.you).toBe(true); expect(place).toBe(field.place(0, home)); for (let i = 1; i < 5; i++) expect(table[i]!.time).toBeGreaterThanOrEqual(table[i - 1]!.time);
  }
}, 90000);

test('a heat: five cars, one lap, nobody turns off or pays for it, and nobody is far away at the end', () => {
  const heat = heatOf(stage); for (const skill of [0.55, 0.85]) {
    const field = new Field(FOUR, heat, ground, { pace: skill, wait: 0.6, spurt: 0.93, back: 0, grip: 1 }), me = createVehicle(heat, ground, 'vesper'), c = me.state, bot = createBot(heat, 0.92), rules = new Laps(heat), events: SimEvent[] = []; me.setAutoGears(true); me.place(...(GRID[4] as [number, number])); field.go(); let t = 0, home = 0, wide = 0;
    for (; t < 130 && (!home || field.drivers.some(f => f.time === null)); t += STEP) { field.drivers.forEach((f, i) => me.meet(f.ghost ? null : f.car, f.who.car, NEWS, i)); field.step(STEP, c, 'vesper'); me.step(STEP, home ? still : bot.control(c, STEP, skill), events); rules.step(c); if (!home && c.s >= heat.road.length) home = t; for (const f of field.drivers) { if (f.time === null) wide = Math.max(wide, Math.abs(f.car.d)); expect(f.car.joker).toBeFalsy(); } }
    expect(home).toBeGreaterThan(50); expect([rules.jokers, rules.penalty]).toEqual([0, 0]); expect(wide).toBeLessThan(6.5); expect(events.filter(e => e.type === 'impact' && e.kind === Hit.Block)).toHaveLength(0); for (const f of field.drivers) { expect(f.time).not.toBeNull(); expect([f.laps.jokers, f.laps.penalty]).toEqual([0, 0]); expect(Math.abs(f.time! - home)).toBeLessThan(14); }
    const { heat: only, place, table } = field.table('You', home, true); expect(only).toBe(true); expect(table[place - 1]!.you).toBe(true);
  }
}, 60000);

test('somebody who crawls along a whole lap behind is driven around, and once the others are home they are ghosts to whoever still has to come by', () => {
  const field = new Field(FOUR, stage, ground, { pace: 0.8, wait: 0, spurt: 0.85, back: 0, grip: 1 }), me = createVehicle(stage, ground, 'vesper'), c = me.state, bot = createBot(stage, 0.92), L = stage.road.lap!, events: SimEvent[] = [], bumps = () => events.filter(e => e.type === 'impact' && e.car !== undefined).length;
  const step = (most: number) => { const k = bot.control(c, STEP, 0.8); if (c.speed > most) { k.throttle = 0; k.brake = c.speed > most + 1 ? 0.3 : 0; } field.drivers.forEach((f, i) => me.meet(f.ghost ? null : f.car, f.who.car, NEWS, i)); field.step(STEP, c, 'vesper'); me.step(STEP, k, events); };
  me.setAutoGears(true); me.place(L * 0.6, 0); field.go(); me.setHeld(false); let t = 0; while (t < 400 && field.drivers.some(f => f.time === null)) { step(7); t += STEP; for (const f of field.drivers) if (f.time === null && f.ghost) throw new Error('a ghost that still races'); }
  expect(c.s).toBeLessThan(L * 3); expect(bumps()).toBeLessThan(5); /* it was a dozen when they saw nobody but those in their own lap */ for (let i = 0; i < 1200; i++) step(7);
  const from = field.drivers.map(f => f.car.s), near = from.map(() => 1e9); events.length = 0; for (const f of field.drivers) { expect(f.ghost).toBe(true); expect(f.car.speed).toBeLessThan(0.5); expect(f.show(1, false).ghost).toBe(true); expect(f.film(f.time! - 1, false)!.ghost).toBe(false); expect(f.film(f.time! + 1, false)!.ghost).toBe(true); }
  for (t = 0; t < 120 && c.s < L * 3.2; t += STEP) { step(99); field.drivers.forEach((f, i) => { near[i] = Math.min(near[i]!, Math.hypot(c.pos[0] - f.car.pos[0], c.pos[2] - f.car.pos[2])); }); }
  expect(c.s).toBeGreaterThan(L * 3.2); expect(Math.min(...near)).toBeLessThan(2.5); /* right through one of them */ expect(bumps()).toBe(0); expect(field.drivers.map(f => f.car.s)).toEqual(from);
}, 90000);

test('they are ghosts as soon as they are home, on the last lap too: whoever comes later gets over the line and right through them', () => {
  const heat = shorter(stage, 2), L = heat.road.lap!, field = new Field(FOUR, heat, ground, { pace: 0.95, wait: 0, spurt: 0.95, back: 0, grip: 1 }), me = createVehicle(heat, ground, 'vesper'), c = me.state, bot = createBot(heat, 0.92), events: SimEvent[] = [];
  const step = (controls: Controls) => { field.drivers.forEach((f, i) => me.meet(f.ghost ? null : f.car, f.who.car, NEWS, i)); field.step(STEP, c, 'vesper'); me.step(STEP, controls, events); };
  me.setAutoGears(true); me.place(...(GRID[4] as [number, number])); me.setHeld(true); field.go(); while (Math.max(...field.drivers.map(f => f.car.s)) < L * 0.4) step(still); me.setHeld(false);
  let t = 0, last = false; for (; t < 200 && c.s < heat.road.length; t += STEP) { step(bot.control(c, STEP, 0.85)); for (const f of field.drivers) { if (f.ghost !== (f.time !== null)) throw new Error('home and no ghost, or the other way round'); last ||= f.ghost && c.s > L; } }
  expect(c.s).toBeGreaterThanOrEqual(heat.road.length); expect(last).toBe(true); for (const f of field.drivers) expect(f.ghost).toBe(true);
  events.length = 0; let near = 1e9; for (t = 0; t < 12; t += STEP) { step(bot.control(c, STEP, 0.85)); for (const f of field.drivers) near = Math.min(near, Math.hypot(c.pos[0] - f.car.pos[0], c.pos[2] - f.car.pos[2])); }
  expect(near).toBeLessThan(2.5); expect(events.filter(e => e.type === 'impact' && e.car !== undefined)).toHaveLength(0);
}, 60000);

test('how good the others are goes by the driving help, and a little by who won the last races', () => {
  const at = (help: 'full' | 'strong' | 'medium' | 'off', lost = 0) => temperFor({ help, aids: LEVELS.off }, lost); expect(at('off').wait).toBeLessThan(at('medium').wait); expect(at('off').spurt).toBeGreaterThan(at('strong').spurt); // without help nobody waits
  for (const help of ['full', 'strong', 'medium', 'off'] as const) { expect(at(help, 2).pace).toBeLessThan(at(help).pace); expect(at(help, -2).pace).toBeGreaterThan(at(help).pace); expect(at(help, 40).pace).toBe(at(help, 4).pace); }
  expect(temperFor({ help: 'custom', aids: LEVELS.medium }, 0)).toEqual(at('medium')); expect(temperFor({ help: 'custom', aids: LEVELS.off }, 0)).toEqual(at('off'));
});

test('once they know how quick somebody is they go by that: slower company for the slow, better tyres for whoever is quicker than the computer', () => {
  const at = (form: number | null, help: 'strong' | 'full' = 'strong') => temperFor({ help, aids: LEVELS.off }, 0, form), quick = formOf({ ...stage, medals: { gold: 227, silver: 0, bronze: 0 } }, 206.81), slow = formOf({ ...stage, medals: { gold: 227, silver: 0, bronze: 0 } }, 300);
  expect(quick).toBeGreaterThan(1.03); expect(slow).toBeLessThan(0.8); expect(at(quick).pace).toBeGreaterThan(at(null).pace); expect(at(quick).grip).toBeGreaterThan(1.1); expect(at(quick).grip).toBeLessThan(1.23); expect(at(slow).pace).toBeLessThan(at(0.9).pace); expect(at(slow).grip).toBe(1); expect(at(0.9, 'full').pace).toBeLessThan(at(0.9).pace);
  const heat = shorter({ ...stage, medals: { gold: 227, silver: 0, bronze: 0 } }, 3); expect(heat.road.length).toBe(3000); expect(Math.abs(formOf(heat, 206.81 * 0.75 + 1) - quick)).toBeLessThan(0.02); // three laps tell as much as four
  // and one lap too: no joker, but as much of a start as the long race has
  const one = heatOf({ ...stage, medals: { gold: 227, silver: 0, bronze: 0 } }); expect(one.road.length).toBe(1000); expect(Math.abs(formOf(one, (206.81 - 4.4) / 4 + 1.9) - quick)).toBeLessThan(0.02);
});

test('in a heat they wait less and drive quicker, for whoever they know and for whoever the car drives along with; a final is what it was', () => {
  for (const help of ['full', 'extra', 'strong', 'medium', 'light', 'off'] as const) for (const form of [null, 0.7, 0.9, 1.08]) {
    const who = { help, aids: LEVELS[help] }, final = temperFor(who, 0, form), heat = temperFor(who, 0, form, true); expect(temperFor(who, 0, form, false)).toEqual(final);
    if (form === null && help !== 'full' && help !== 'extra') { expect(heat).toEqual(final); continue; } expect(heat.wait).toBeLessThan(final.wait); expect(heat.pace).toBeLessThanOrEqual(1); expect(heat.spurt).toBeLessThanOrEqual(1); expect(heat.pace + heat.grip).toBeGreaterThan(final.pace + final.grip); expect(heat.grip).toBeLessThan(1.33);
  }
});

test('a driver of the computer who knows only some of the others can still be put back on the road', () => {
  const [a, b, c] = [0, 12, 24].map(s => { const v = createVehicle(stage, ground, 'vesper'); v.place(s, 0); return v; }) as [ReturnType<typeof createVehicle>, ReturnType<typeof createVehicle>, ReturnType<typeof createVehicle>];
  a.meet(b.state, 'vesper', NEWS, 0); a.meet(c.state, 'vesper', NEWS, 2); for (let i = 0; i < 10; i++) a.step(STEP, still, []); expect(() => a.place(40, 0)).not.toThrow(); expect(a.state.s).toBeCloseTo(40, 0);
});

test('a dead heat goes to the player, on the road as in the table: whoever is told they came first has won', () => {
  const others = [61, 60, 70, null].map((time, i) => ({ who: { name: 'F' + i }, time, stageLength: 1000, car: { s: 900 }, laps: { penalty: 0 } })), field = Object.assign(Object.create(Field.prototype) as Field, { drivers: others });
  for (const [time, place] of [[59.9, 1], [60, 1], [60.1, 2], [61, 2], [80, 4]] as const) { const t = field.table('You', time); expect(t.place).toBe(place); expect(field.place(0, time)).toBe(place); expect(t.table[place - 1]!.you).toBe(true); expect(time <= t.table[0]!.time).toBe(place === 1); }
});
