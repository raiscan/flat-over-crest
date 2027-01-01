import { beforeAll, describe, expect, test } from 'bun:test';
import { ALL_CARS, CAR_SPEC, DRAGSTERS, HOUSE_CARS, SHED, isDragster, type CarId, type Controls, type Ground, type SimEvent, type StageData } from '../../src/contracts.ts';
import { DragBook, FAIR, FuelBook, opponent, planFor } from '../../src/game/drag.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { awardMedal } from '../../src/game/rules.ts';
import { BEAT, CORD, FORGOTTEN, holdOf, LAG, paceOf, StripFoe, StripRace, straight, stripAids, stripTuning, timed, type Rules } from '../../src/game/strip.ts';
import { MASTS } from '../../src/gfx/airfield.ts';
import { DRAG_TIMES } from '../../src/shared/drag-times.ts';
import { aimFor, dragMedals, dragPace, driverOf, expected, HASTE, headStart, rivalPace } from '../../src/shared/drag.ts';
import { stripFit, suits } from '../../src/shared/fit.ts';
import { FOES } from '../../src/shared/foes.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { clamp } from '../../src/shared/mathx.ts';
import { monster } from '../../src/shared/monsters.ts';
import { APART, LINES, MID, STRIPS, WALL, distanceOf, wordFor } from '../../src/shared/strip.ts';
import { against, OWNERS, ROUNDS } from '../../src/shared/topfuel.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { bodyOf, TEAM, tuningFor } from '../../src/sim/tuning.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { run } from '../../tools/drag.ts';

const DT = 1 / 120, QUARTER = STRIPS[0]!;
let stage: StageData, ground: Ground;
beforeAll(async () => { stage = await generateStage(QUARTER); ground = createGround(stage); });

type Hands = (race: StripRace, c: Controls) => void;
const foot: Hands = (_, c) => { c.throttle = 1; };
/** foot and brake, and off the brake so many seconds after green (below zero: before) */
const letGo = (after: number): Hands => (race, c) => { c.throttle = 1; c.brake = Number(race.now < race.mine.green + after); };

/** A race as the game drives it. The other lane is empty without `them`. */
function start(id: CarId = 'vesper', { rules = {}, them, wait = 0, aim = 14, help = 'strong' }: { rules?: Partial<Rules>; them?: CarId; wait?: number; aim?: number; help?: 'off' | 'strong' } = {}) {
  const tuning = stripTuning(tuningFor(id, stripFit(QUARTER, TEAM, id, false)), QUARTER), car = createVehicle(stage, ground, id, tuning); car.setAids(stripAids(LEVELS[help]));
  const rival = them ? new StripFoe(driverOf(them, () => 0), stage, ground, { time: aim, react: .3, best: dragPace(them, false, QUARTER)![1] }, false) : null;
  const race = new StripRace(stage, car, tuning, id, { strict: false, byHand: false, ...rules }, rival, wait, 0), events: SimEvent[] = [];
  const go = (hands: Hands, until: (r: StripRace) => boolean) => {
    for (let i = 0; i < 120 * 90 && !until(race); i++) {
      const c = straight(race.mine.car, 0, { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }); hands(race, c); race.step(DT, c, events); events.length = 0;
    }
    expect(until(race)).toBe(true); return race;
  };
  return { race, go };
}
const home = (r: StripRace) => !!r.mine.time, away = (r: StripRace) => r.mine.away;

describe('the start', () => {
  test('three amber lamps half a second apart, then green, in both lanes', () => {
    const { race, go } = start('vesper', { them: 'biscuit' }), seen: number[] = [], when: number[] = [];
    go((r, c) => { const n = r.lamps(r.mine); if (n !== seen.at(-1)) { seen.push(n); when.push(r.now); } expect(r.lamps(r.rival!.lane)).toBe(n); c.throttle = 0; }, r => r.now > r.mine.green + .1);
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]); for (let i = 3; i < 6; i++) expect(when[i]! - when[i - 1]!).toBeCloseTo(BEAT, 1); expect(race.mine.away).toBe(false);
  });
  test('with the foot down all along the car waits for green and leaves by itself', () => {
    const { race, go } = start(); go(foot, r => r.now > r.mine.green - DT); expect(race.mine.away).toBe(false); expect(Math.abs(race.mine.at)).toBeLessThan(.02);
    go(foot, away); expect(race.mine.off).toBeGreaterThanOrEqual(LAG); expect(race.mine.off).toBeLessThan(LAG + .02); expect(race.mine.soon).toBe(false);
  });
  test('whoever holds the brake as well can be quicker off the line', () => {
    const { race, go } = start('vesper', { rules: { strict: true } }); go(letGo(.06), away); expect(race.mine.off).toBeGreaterThan(.05); expect(race.mine.off).toBeLessThan(.09); expect(race.mine.soon).toBe(false);
  });
  test('too soon is a red light, but only for those who drive with little help', () => {
    const hasty = start('vesper', { rules: { strict: true }, them: 'biscuit' }); hasty.go(letGo(-.2), away); expect(hasty.race.mine.soon).toBe(true); expect(hasty.race.mine.off).toBeLessThan(0);
    expect([hasty.race.lamps(hasty.race.mine), hasty.race.lamps(hasty.race.rival!.lane)]).toEqual([6, 4]);
    hasty.go(foot, home); expect(hasty.race.winner).toBe(-1);
    const small = start(); small.go(letGo(-.2), away); expect(small.race.mine.soon).toBe(false); expect(small.race.mine.off).toBeGreaterThanOrEqual(0);
  });
  test('nobody has to press anything clever: the push bike starts on its pedals', () => {
    const { race, go } = start('secondwind'); let left = false; go((_, c) => { left = !left; c.throttle = Number(left); c.brake = Number(!left); }, away); expect(race.mine.feet).toBe(true); expect(race.mine.off).toBeGreaterThanOrEqual(0);
  });
});

describe('the gears', () => {
  test('a change on the green light beats an early one, and that beats none', () => {
    const at = (light: number): Hands => (r, c) => { c.throttle = 1; c.shiftUp = light === 4 ? r.mine.light === 4 && r.mine.revs >= 1 : r.mine.light === light; };
    const perfect = start().go(at(4), home).mine, good = start().go(at(3), home).mine, none = start().go(foot, home).mine;
    expect(perfect.changes).toBeGreaterThan(2); expect(perfect.perfect).toBe(perfect.changes); expect(good.perfect).toBe(0); expect(none.perfect).toBe(0); expect(none.word).toBe('late');
    expect(perfect.time).toBeLessThan(good.time - .1); expect(perfect.time).toBeLessThan(none.time - .3);
  });
  test('the button next to it does the same, and holding it is one press', () => {
    const { race, go } = start(); go((r, c) => { c.throttle = 1; c.handbrake = Number(r.mine.light === 4 || r.mine.car.shifting); }, home); expect(race.mine.perfect).toBeGreaterThan(2); expect(race.mine.car.handbrake).toBeLessThan(.5);
    const held = start(); held.go((_, c) => { c.throttle = 1; c.handbrake = 1; }, home); expect(held.race.mine.perfect).toBe(0);
  });
  test('an electric car has no gears, and so no light', () => {
    const { race, go } = start(HOUSE_CARS.find(id => CAR_SPEC[id].electric)); let lit = 0; go((r, c) => { c.throttle = 1; lit = Math.max(lit, r.mine.light); }, home); expect(race.mine.geared).toBe(false); expect(lit).toBe(0); expect(race.mine.changes).toBe(0);
  });
});

describe('the steering', () => {
  test('with the help on, every machine stays in its lane, whatever the stick does', () => {
    for (const id of ['vesper', 'biscuit', 'stilts', 'trophee', 'sidekick', 'six', 'toaster', 'boilwash', 'secondwind', ...DRAGSTERS] as const) for (const way of [1, -1, 0]) {
      const { race, go } = start(id, { rules: { hold: true } }); let most = 0;
      go((r, c) => { c.throttle = 1; c.steer = way || Math.sign(Math.sin(r.now * 3) + Math.sin(r.now * 7.3)); most = Math.max(most, Math.abs(r.mine.car.d)); }, home); expect(race.mine.wide).toBe(false); if (most + bodyOf(id).radius > MID + .05) expect(`${id} ${way}: ${most}`).toBe('in its lane');
      if (way) expect(most).toBeGreaterThan(.7); // it does what the stick says, as far as there is room
    }
  });
  test('a touch of the stick, and hands off: with the help it runs straight on, and without it goes where it points', () => {
    const far = (hold: boolean) => { let most = 0; start('vesper', { rules: { hold } }).go((r, c) => { const t = r.now - r.mine.green; c.throttle = 1; c.steer = t > 1.5 && t < 2 ? 1 : 0; most = Math.max(most, Math.abs(r.mine.car.d)); }, home); return most; };
    expect(far(true)).toBeWithin(.1, 1.5); expect(far(false)).toBeGreaterThan(MID);
  });
  test('without any help a hand that is a fifth of a second late can hold it', () => {
    for (const id of ['vesper', 'tarn', 'fubuki', 'biscuit', 'citizen', 'ladybird', 'sidekick', 'daft', ...DRAGSTERS] as const) {
      const { go } = start(id, { help: 'off' }), seen: number[] = []; let most = 0;
      go((r, c) => { const { car, green } = r.mine, t = r.now - green; seen.push(car.d + .7 * car.vel[0]); const off = seen.at(-25) ?? 0; c.throttle = 1; c.steer = t < 1 ? 0 : t < 1.25 ? 1 : clamp(-off * .4, -1, 1); most = Math.max(most, Math.abs(car.d)); }, home);
      if (most > MID) expect(`${id}: ${most}`).toBe('in its lane');
    }
  });
  test('whoever wants a car that catches its slides or steers along has it here too', () => {
    expect((['off', 'light', 'medium', 'strong', 'extra', 'full'] as const).map(l => holdOf(LEVELS[l]))).toEqual([false, false, true, true, true, true]); expect(holdOf({ ...LEVELS.off, lane: 1 })).toBe(true); expect(holdOf({ ...LEVELS.full, lane: 0, counter: 0 })).toBe(false);
  });
});

describe('the finish', () => {
  test('the times on the boards are those of the race, and the film shows the same', () => {
    const { race, go } = start('vesper', { them: 'biscuit', aim: 13.4 }), seen: string[] = []; const note = (now?: number) => { const v = race.view(2, now); return JSON.stringify([v.line, v.lamp, v.clock.map(c => c < 0 ? -1 : +c.toFixed(3)), v.speed.map(s => +s.toFixed(2)), v.won]); };
    expect(race.view(2).clock).toEqual([-1, -1]); const moments: number[] = [];
    go((_, c) => { c.throttle = 1; if (Math.round(race.now / DT) % 60 === 0) { moments.push(race.now); seen.push(note()); } }, r => !!r.mine.time && !!r.rival!.lane.time && r.over > 2);
    const v = race.view(2), them = race.rival!.lane; expect(v.clock).toEqual([race.mine.time, them.time]); expect(v.speed[0]).toBe(Math.round(race.mine.speed * 2)); /* as on the slip */ expect(v.won).toBe(race.winner); expect(v.line).toBe(0);
    moments.forEach((now, i) => { if (seen[i] !== note(now)) expect(now).toBe(-1); }); // the same picture for every moment, long after it
  });
  test('whoever leaves the lane has lost, however quick', () => {
    const { race, go } = start('vesper', { them: 'pogo', aim: 40 }); go((r, c) => { if (r.mine.at > 60) straight(r.mine.car, r.mine.wide ? 0 : 4.4, c); c.throttle = 1; }, r => !!r.mine.time && !!r.rival!.lane.time); expect(race.mine.time).toBeLessThan(race.rival!.lane.time); expect(race.mine.wide).toBe(true); expect(race.winner).toBe(-1); expect(race.view(2).won).toBe(-1);
  });
  test('they come home when they mean to, and first is whoever crosses the line first', () => {
    for (const [aim, winner] of [[12.2, -1], [16, 1]] as const) {
      const { race, go } = start('vesper', { them: 'biscuit', aim }); go(foot, r => !!r.mine.time && !!r.rival!.lane.time); expect(race.rival!.lane.time).toBeGreaterThan(aim - .5); expect(race.rival!.lane.time).toBeLessThan(aim + .5); expect(race.winner).toBe(winner);
    }
    const ahead = start('vesper', { them: 'biscuit', aim: 13, wait: 6 }); ahead.go(foot, r => !!r.mine.time && !!r.rival!.lane.time); expect(ahead.race.winner).toBe(1); expect(ahead.race.lead).toBeGreaterThan(4); // six seconds of head start
  });
  test('the film begins with whoever leaves first, and the clock with the player', () => {
    for (const wait of [-4, 0, 3]) {
      const { race, go } = start('vesper', { them: 'biscuit', aim: 15, wait }); go(foot, r => !!r.mine.time && !!r.rival!.lane.time); const { mine, rival } = race, them = rival!.lane, car = vehicleState(), first = Math.min(mine.green, them.green);
      expect(race.zero).toBeWithin(first - 1e-9, first + DT * 1.5); expect(race.film - race.clock).toBeCloseTo(mine.green - first, 1); expect(race.clock).toBeCloseTo(race.now - mine.green, 1);
      rival!.tape.sample(0, car); expect(Math.abs(car.s - them.from)).toBeLessThan(.05); expect(Math.abs(car.speed)).toBeLessThan(.3); // they still stand on their line
      const v = race.view(2, race.zero + them.green - first + them.time + .01); expect(v.clock[1]).toBe(them.time);
    }
  });
  test('a change of mind in the pause counts at once', () => {
    const { race, go } = start('vesper', { rules: { byHand: true } }); go(foot, r => r.mine.away && r.mine.car.rpm > 6000); expect(race.mine.car.gear).toBe(1); go(foot, r => r.now > r.mine.green + 6); expect(race.mine.car.gear).toBe(1); expect(race.mine.changes).toBe(0);
    race.mine.rules = { strict: false, byHand: false }; go(foot, home); expect(race.mine.car.gear).toBeGreaterThan(2);
  });
  test('both of them stop long before the end of the runway', () => {
    const fastest = ALL_CARS.reduce((a, b) => DRAG_TIMES[b]![0][1] < DRAG_TIMES[a]![0][1] ? b : a), slowest = ALL_CARS.reduce((a, b) => DRAG_TIMES[b]![0][0] > DRAG_TIMES[a]![0][0] ? b : a);
    for (const id of ['vesper', 'daft', fastest, slowest] as const) { const { race, go } = start(id); go(foot, r => !!r.mine.time && Math.abs(r.mine.car.speed) < .5); expect(race.mine.at).toBeLessThan(402 + 600); expect(Math.abs(race.mine.car.d)).toBeLessThan(1.5); }
  });
});

describe('the parachute', () => {
  const open = (r: StripRace) => r.mine.car.shed![2]! > 0;
  test('one press of the button behind the line opens it; a button still held down from the last change does not', () => {
    const { race, go } = start('longstory'); go((_, c) => { c.throttle = 1; c.handbrake = 1; }, home); go((_, c) => { c.handbrake = 1; }, r => r.over > .4); expect(race.cord).toBe(false); expect(open(race)).toBe(false);
    go(() => { /* let go */ }, r => r.over > .5); go((_, c) => { c.handbrake = 1; }, r => r.over > .55); expect(race.cord).toBe(true); go(() => { /* once is enough */ }, r => r.over > 1.5); expect(race.mine.car.shed![2]).toBe(1);
  });
  test('whoever forgets gets it all the same, and the computer pulls its own', () => {
    const { race, go } = start('earlyriser', { them: 'shedload', aim: 7 }); let mine = 0, theirs = 0; const them = race.rival!; let since = 0;
    go((r, c) => { c.throttle = 1; if (them.lane.time) since += DT; if (!theirs && them.car.shed![2]! > 0) theirs = since; if (!mine && open(r)) mine = r.over; }, r => !!mine && !!theirs); expect(mine).toBeCloseTo(FORGOTTEN, 1); expect(theirs).toBeCloseTo(CORD, 1);
  });
  test('front wheels that hung in the air soon turn with the road again, instead of smoking all the way down the strip', () => {
    for (const id of DRAGSTERS) {
      const { race, go } = start(id); let dragged = 0;
      go((_, c) => { c.throttle = 1; if (race.mine.car.wheels.slice(0, 2).some(w => w.contact && w.slipLong < -5)) dragged += DT; }, r => !!r.mine.time && Math.abs(r.mine.car.speed) < .5); expect(dragged).toBeLessThan(.5);
    }
  });
  test('it brings them to a stop on the runway, over every distance', () => {
    for (const id of DRAGSTERS) { const { race, go } = start(id); go(foot, r => !!r.mine.time && Math.abs(r.mine.car.speed) < .5); expect(race.mine.at).toBeLessThan(402 + 620); expect(Math.abs(race.mine.car.d)).toBeLessThan(3); }
  });
});

describe('the times', () => {
  test('every machine there is has been timed, and its medals are in order', () => {
    expect(ALL_CARS.filter(id => !DRAG_TIMES[id])).toEqual([]);
    for (const id of ALL_CARS) for (const real of [false, true]) for (const spec of STRIPS) {
      const [hold, best] = dragPace(id, real, spec)!, m = dragMedals(id, real, spec); if (!(best <= m.gold && m.gold < m.silver && hold <= m.silver && m.silver < m.bronze)) expect(`${id} ${real} ${spec.id}`).toBe('in order');
    }
  });
  test('a few of them, measured again', async () => {
    for (const [id, real] of [['vesper', false], ['biscuit', true], ['secondwind', false], ['daft', false]] as const) for (const ace of [false, true]) expect(run(stage, ground, id, real, ace).time).toBeCloseTo(dragPace(id, real, QUARTER)![Number(ace)]!, 1);
  });
  test('the thumbs-up is for the gears that are quickest, and the team fits them for whoever has not chosen any', async () => {
    const mile = await generateStage(STRIPS[2]!), long = createGround(mile);
    for (const [id, real, at] of [['vesper', false, stage], ['vesper', false, mile], ['pip', true, stage], ['errand', false, mile], ['highc', false, stage]] as const) {
      const times = ([-1, 0, 1] as const).map(g => run(at, at === stage ? ground : long, id, real, false, g).time + run(at, at === stage ? ground : long, id, real, true, g).time), want = suits(at.spec, id, real);
      expect(times[want.gears + 1]! - Math.min(...times)).toBeLessThan(.05); expect(stripFit(at.spec, TEAM, id, real)).toEqual({ ...TEAM, tyres: 'road', gears: want.gears });
    }
    const own = { ...TEAM, gears: -1 } as const; expect(stripFit(QUARTER, own, 'vesper', false).gears).toBe(-1); expect(new Set(ALL_CARS.map(id => suits(QUARTER, id).gears)).size).toBe(3);
  }, 20000);
  test('an empty runway tells the same time as the strip', () => {
    for (const [id, real] of [['vesper', false], ['biscuit', true], ['bull', false]] as const) for (const ace of [false, true]) expect(paceOf(id, tuningFor(id, stripFit(QUARTER, TEAM, id, real), real), QUARTER, LEVELS.strong, ace)).toBeCloseTo(run(stage, ground, id, real, ace).time, 1);
  });
  test('a trial run that leaves its lane or stands about has no time, and nobody waits for it', () => {
    const go = (hands: Partial<Controls>) => { const tuning = stripTuning(tuningFor('vesper', stripFit(QUARTER, TEAM, 'vesper', false)), QUARTER), car = createVehicle(stage, ground, 'vesper', tuning); return timed(car, tuning, QUARTER, 'vesper', false, () => ({ steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false, ...hands })).time; };
    expect(go({ steer: 1 })).toBe(Infinity); expect(go({ throttle: 0 })).toBe(Infinity); expect(go({})).toBeLessThan(20);
  });
  test('the distances have words for both kinds of people', () => {
    expect(STRIPS.map(s => wordFor(s, true))).toEqual(['Quarter mile', 'Half mile', 'One mile']); expect(STRIPS.map(s => wordFor(s, false))).toEqual(['402 metres', '805 metres', '1,609 metres']); expect(distanceOf(STRIPS[2]!)).toBeCloseTo(1609.344, 6);
  });
});

describe('who comes to the other lane', () => {
  test('nobody the player has not met', () => {
    const known = new Set<CarId>(HOUSE_CARS.filter(id => id !== 'moonster' && !SHED.includes(id as never)).slice(0, 12)), seen = (id: CarId) => known.has(id); let n = 0; const luck = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) { const foe = opponent(FAIR, 'vesper', false, STRIPS[i % 3]!, undefined, seen, null, luck); expect(known.has(foe.car)).toBe(true); }
    const stranger = ALL_CARS.find(id => !known.has(id))!; expect(opponent({ rival: stranger, ahead: true }, 'vesper', false, QUARTER, undefined, seen, null, luck).car).not.toBe(stranger); // not even if a saved wish asks for it
    for (const id of HOUSE_CARS.filter(monster)) for (let i = 0; i < 60; i++) expect(opponent({ rival: id, ahead: true }, 'vesper', false, QUARTER, undefined, () => true, null, luck).livery.body).not.toBe('matador');
  });
  test('a fair race is close, easier after a few lost ones and harder after a few won ones', () => {
    const at = (lost: number) => aimFor(13, lost, .5); expect(at(0)).toBeCloseTo(13, 6); expect(at(2)).toBeGreaterThan(at(1)); expect(at(-2)).toBeLessThan(at(0)); expect(at(99)).toBeLessThan(13 * 1.07); expect(at(-99)).toBeGreaterThan(13 * .98);
    const { plan, wait } = planFor(FAIR, driverOf('biscuit', () => 0), 'vesper', false, QUARTER, undefined, 0, () => .5); expect(wait).toBe(0); expect(plan.time).toBeCloseTo(expected('vesper', false, QUARTER), 6);
  });
  test('a fair rival knows how the car is set up today', () => {
    const [hold] = dragPace('vesper', false, QUARTER)!; expect(expected('vesper', false, QUARTER, undefined, hold + 1)).toBeCloseTo(hold + 1, 6); expect(expected('vesper', false, QUARTER, hold - 1)).toBeLessThan(hold - .7);
    const short = expected('vesper', false, QUARTER, hold - .6, hold + 1); expect(short).toBeGreaterThan(hold + .3); expect(short).toBeLessThanOrEqual(hold + 1); // that was in better gears
    expect(expected('vesper', false, QUARTER, undefined, hold - 1.5)).toBeCloseTo(hold - 1.5, 6); // an engine from the shop
    expect(planFor(FAIR, driverOf('biscuit', () => 0), 'vesper', false, QUARTER, undefined, 0, () => .5, [15, 14]).plan.time).toBeCloseTo(15, 6);
  });
  test('whoever does nearly everything right can win every fair race, however many they have won before', () => {
    for (const real of [false, true]) for (const spec of STRIPS) for (const id of ALL_CARS) for (const lost of [0, -2, -9]) for (const share of [null, 0, .5]) {
      const [hold, best] = dragPace(id, real, spec)!, own = share === null ? undefined : best + share * (hold - best), foe = opponent(FAIR, id, real, spec, own, () => true, null, () => .5), { plan, wait } = planFor(FAIR, foe, id, real, spec, own, lost, () => 0 /* it is their day */);
      if (plan.time + wait < best + .099) expect(`${id} ${real} ${spec.id} after ${-lost} wins: ${(plan.time + wait).toFixed(2)}`).toBe(`after ${best}`);
    }
    expect(planFor(FAIR, driverOf('biscuit', () => 0), 'vesper', false, QUARTER, undefined, -9, () => 0, [15, 14.6]).plan.time).toBeCloseTo(14.7, 6); // in the wrong gears that is later
  });
  test('it goes by how the player drove just now, and not for ever by one lucky run', () => {
    const m = new Map<string, string>(), store = () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }), book = new DragBook(store), [hold, best] = dragPace('vesper', false, QUARTER)!, run = (time: number) => ({ off: .1, start: 2, half: 7, time, speed: 50, perfect: 3, changes: 4 }), aim = () => expected('vesper', false, QUARTER, book.usual('vesper', false, QUARTER));
    expect(book.usual('vesper', false, QUARTER)).toBeUndefined(); expect(aim()).toBe(hold); expect(book.keep('vesper', false, QUARTER, run(best + .05))).toBe(true); expect(aim()).toBeCloseTo(best + .05, 6); expect(book.keep('vesper', false, QUARTER, run(hold))).toBe(false); expect(aim()).toBeCloseTo(hold, 6);
    expect(book.keep('vesper', false, QUARTER, run(hold + 9))).toBe(false); expect(aim()).toBe(hold); expect(book.usual('vesper', false, STRIPS[1]!)).toBeUndefined(); // somebody who has dawdled once is not taken for a snail
    const later = new DragBook(store); expect(later.usual('vesper', false, QUARTER)).toBeWithin(best + .1, best + .4); book.reset(); expect(book.usual('vesper', false, QUARTER)).toBeUndefined();
  });
  test('whoever has just lost with the foot down and nothing else wins the next race like that', () => {
    for (const real of [false, true]) for (const spec of STRIPS) for (const id of ALL_CARS) {
      const [hold] = dragPace(id, real, spec)!, foe = opponent(FAIR, id, real, spec, hold, () => true, null, () => .5), { plan, wait } = planFor(FAIR, foe, id, real, spec, hold, 1, () => 0 /* it is their day */); if (plan.time + wait <= hold) expect(`${id} ${real} ${spec.id}: ${(plan.time + wait).toFixed(2)}`).toBe(`after ${hold}`);
    }
  });
  test('in a fair race whoever comes can also be home on time, however slow or quick the player is', () => {
    let n = 0; const luck = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647, mid = () => .5;
    for (const real of [false, true]) for (const spec of STRIPS) for (const id of ALL_CARS) for (let i = 0; i < 4 && !isDragster(id) /* those are lent for an evening of their own */; i++) {
      const foe = opponent(FAIR, id, real, spec, undefined, () => true, null, luck), { plan, wait } = planFor(FAIR, foe, id, real, spec, undefined, 0, mid), haste = (plan.best - .1) / (plan.time - plan.react);
      expect(haste).toBeWithin(HASTE[0] - 1e-9, HASTE[1] + 1e-9); expect(plan.time + wait).toBeCloseTo(expected(id, real, spec), 6); if (Math.abs(wait) > 1) expect(id).toBe('secondwind'); // on pedals: there is nothing else as slow
    }
  });
  test('the push bike and its fair rival come home together', async () => {
    const spec = STRIPS[2]!, foe = opponent(FAIR, 'secondwind', false, spec, undefined, () => true, null, () => .3), { plan, wait } = planFor(FAIR, foe, 'secondwind', false, spec, undefined, 0, () => .5); expect(wait).toBeGreaterThan(1);
    const long = await generateStage(spec), under = createGround(long), tuning = stripTuning(tuningFor('secondwind', stripFit(spec, TEAM, 'secondwind', false)), spec), car = createVehicle(long, under, 'secondwind', tuning); car.setAids(stripAids(LEVELS.strong));
    const race = new StripRace(long, car, tuning, 'secondwind', { strict: false, byHand: false }, new StripFoe(foe, long, under, plan, false), wait, 0); for (let i = 0; i < 120 * 150 && !(race.mine.time && race.rival!.lane.time); i++) race.step(DT, { ...straight(race.mine.car, 0, { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }), throttle: 1 }, []);
    expect(race.mine.time).toBeGreaterThan(60); expect(race.lead).toBeLessThan(5);
  });
  test('whoever is slower leaves first, if the player wants that', () => {
    const quick = ALL_CARS.reduce((a, b) => dragPace(b, false, QUARTER)![1] < dragPace(a, false, QUARTER)![1] ? b : a), mid = () => .5;
    expect(planFor({ rival: quick, ahead: true }, driverOf(quick, mid), 'biscuit', false, QUARTER, undefined, 0, mid).wait).toBeGreaterThan(.5); expect(planFor({ rival: 'biscuit', ahead: true }, driverOf('biscuit', mid), quick, false, QUARTER, undefined, 0, mid).wait).toBeLessThan(-.5);
    expect(planFor({ rival: quick, ahead: false }, driverOf(quick, mid), 'biscuit', false, QUARTER, undefined, 0, mid).wait).toBe(0); expect(headStart(100, 10)).toBe(20);
  });
});

describe('a top fuel evening', () => {
  test('three races against the other three, each with an owner from the rallies', () => {
    for (const mine of DRAGSTERS) { const them = Array.from({ length: ROUNDS }, (_, i) => against(mine, i)); expect(new Set([mine, ...them]).size).toBe(4); }
    for (const id of DRAGSTERS) { expect(FOES.some(f => f.name === OWNERS[id])).toBe(true); const foe = driverOf(id, () => 0); expect([foe.name, foe.car]).toEqual([OWNERS[id], id]); expect(foe.livery.primary).toBe(CAR_SPEC[id].works.primary); }
  });
  test('the one who comes is as quick as the player, whatever they come in', () => {
    const want = { rival: 'shedload', ahead: false, ride: 'longstory', round: 1 } as const, foe = opponent(want, 'longstory', false, QUARTER, undefined, () => false, null, () => .5); expect(foe.car).toBe('shedload');
    const { plan, wait } = planFor(want, foe, 'longstory', false, QUARTER, undefined, 0, () => .5); expect(wait).toBe(0); expect(plan.time).toBeCloseTo(expected('longstory', false, QUARTER), 6);
    const race = start('longstory', { them: 'shedload', aim: plan.time }); race.go(foot, r => !!r.mine.time && !!r.rival!.lane.time); expect(race.race.lead).toBeLessThan(.3);
  });
  test('gold for three in a row, silver after one defeat, bronze for whoever does not give up', () => {
    const kept = new Map<string, string>(), store = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }), book = new FuelBook(store), night = (id: 'flipflop' | 'shedload', lost: number) => { let cup = 0; for (let round = 0; round < ROUNDS; round++) { for (; lost > 0 && round === 1; lost--) expect(book.enter(id, round, false)).toBe(0); cup = book.enter(id, round, true); } return cup; };
    expect(night('flipflop', 5)).toBe(1); expect(night('flipflop', 1)).toBe(2); expect(book.cup('flipflop')).toBe(2); expect(night('flipflop', 0)).toBe(3); expect(night('flipflop', 4)).toBe(1); expect(book.cup('flipflop')).toBe(3); expect(book.cup('shedload')).toBe(0);
    book.enter('shedload', 0, true); book.enter('shedload', 0, true); expect(book.round('shedload')).toBe(1); book.enter('shedload', 0, false); expect(book.lost('shedload')).toBe(0); // a race that is won stays won
    const again = new FuelBook(store); expect([again.cup('flipflop'), again.round('shedload')]).toEqual([3, 1]); expect([...kept.keys()]).toEqual(['foc.v1.topfuel']);
    for (const junk of ['{', '[]', '7', '{"flipflop":[4,0,0]}', '{"flipflop":[1,3,0]}', '{"flipflop":[1,0]}', '{"flipflop":[1,0.5,0]}', '{"vesper":[1,0,0]}']) { kept.set('foc.v1.topfuel', junk); expect(new FuelBook(store).cup('flipflop')).toBe(0); }
    const full = new FuelBook(() => ({ getItem: () => null, setItem() { throw new Error('full'); }, removeItem() {} })); full.enter('longstory', 0, true); expect(full.round('longstory')).toBe(1);
    // full from now on: what is played in this window counts, and not the older page in the store
    let room = true; const tight = new FuelBook(() => ({ ...store(), setItem: (k, v) => { if (!room) throw new Error('full'); kept.set(k, v); } })); tight.reset(); tight.enter('earlyriser', 0, true); room = false; tight.enter('earlyriser', 1, true); expect(tight.round('earlyriser')).toBe(2); expect(tight.enter('earlyriser', 2, true)).toBe(3); expect(tight.cup('earlyriser')).toBe(3);
    room = true; tight.enter('flipflop', 0, false); expect(new FuelBook(store).cup('earlyriser')).toBe(3);
  });
});

describe('the book', () => {
  const run_ = (time: number) => ({ off: .1, start: 2, half: time * .6, time, speed: 50, perfect: 3, changes: 4 }), shelf = () => { const kept = new Map<string, string>(); return { kept, store: () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }) }; };
  test('the faster run stays, for each machine and each distance', () => {
    const { kept, store } = shelf(), book = new DragBook(store); expect(book.best('vesper', false, QUARTER)).toBeNull(); expect(book.medal('vesper', false, QUARTER)).toBeNull();
    expect(book.keep('vesper', false, QUARTER, run_(13))).toBe(true); expect(book.keep('vesper', false, QUARTER, run_(14))).toBe(false); expect(book.keep('vesper', false, STRIPS[1]!, run_(22))).toBe(true);
    const again = new DragBook(store); expect(again.best('vesper', false, QUARTER)!.time).toBe(13); expect(again.best('vesper', false, STRIPS[1]!)!.time).toBe(22); expect(again.best('biscuit', false, QUARTER)).toBeNull(); expect([...kept.keys()]).toEqual(['foc.v1.drag']);
  });
  test('a game open twice loses nothing, and a damaged book is an empty one', () => {
    const { kept, store } = shelf(), a = new DragBook(store), b = new DragBook(store); a.keep('vesper', false, QUARTER, run_(12.5)); b.keep('vesper', false, QUARTER, run_(13)); expect(new DragBook(store).best('vesper', false, QUARTER)!.time).toBe(12.5);
    for (const junk of ['{', '[]', '7', '{"vesper":{"1":[1,2]}}', '{"nobody":{"1":[0.1,2,7,13,50,3,4]}}', '{"vesper":{"9":[0.1,2,7,13,50,3,4]}}', '{"vesper":{"1":[0.1,2,7,null,50,3,4]}}']) { kept.set('foc.v1.drag', junk); expect(new DragBook(store).best('vesper', false, QUARTER)).toBeNull(); }
    const full = { getItem: () => null, setItem() { throw new Error('full'); }, removeItem() {} }; const book = new DragBook(() => full); expect(book.keep('vesper', false, QUARTER, run_(13))).toBe(true); expect(book.best('vesper', false, QUARTER)!.time).toBe(13);
  });
  test('the medal is worked out from what is printed on the slip', () => {
    const book = new DragBook(shelf().store), m = dragMedals('vesper', false, QUARTER); book.keep('vesper', false, QUARTER, run_(Math.floor(m.gold * 100) / 100 + .004)); expect(book.medal('vesper', false, QUARTER)).toBe('gold');
    const close = new DragBook(shelf().store), time = m.gold - .0002; expect(awardMedal(time, m)).toBe('gold'); close.keep('vesper', false, QUARTER, run_(time)); expect(close.medal('vesper', false, QUARTER)).toBe('gold'); expect(Math.floor(close.best('vesper', false, QUARTER)!.time * 100)).toBe(Math.floor(time * 100)); // gold on the slip is gold in the book
  });
});

describe('the place', () => {
  test('two lanes of the same tarmac, dead level from the wet patch to the far end', () => {
    const hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 } as Parameters<Ground['sample']>[2]; let low = 0, high = 0; const seen = new Set<number>();
    for (let s = -40; s < LINES[2]! + 1000; s += 3.7) for (const x of [-1, 0, 1, APART - 1, APART, APART + 1]) { ground.sample(x, -s, hit); low = Math.min(low, hit.y); high = Math.max(high, hit.y); seen.add(hit.surface); }
    expect(low).toBeGreaterThan(-.001); expect(high).toBeLessThan(.001); expect(seen.size).toBe(1);
  });
  test('nothing and nobody stands in the lanes, and no camera either', () => {
    const inside = (x: number, z: number, room = 0) => Math.abs(x - MID) < WALL + room && -z > -46 && -z < LINES[2]! + 1000;
    for (const p of stage.props) { const at = p.path ? p.path.filter((_, i) => i % 3 !== 1) : [p.x, p.z]; for (let i = 0; i < at.length; i += 2) if (inside(at[i]!, at[i + 1]!, .3)) expect(p.type).toBe('behind the wall'); }
    const c = stage.colliders.circles; for (let i = 0; i < c.length; i += 5) expect(inside(c[i]!, c[i + 1]!, c[i + 2]!)).toBe(false);
    for (const cam of stage.cameras) { expect(Math.min(Math.abs(cam.x), Math.abs(cam.x - APART))).toBeGreaterThan(2.2); for (let i = 0; i < MASTS.count; i++) { const s = MASTS.first + i * MASTS.every, x = MID + (i % 2 ? 1 : -1) * (s < MASTS.stands ? MASTS.back : MASTS.near); expect(Math.hypot(cam.x - x, cam.s - s)).toBeGreaterThan(.8); } }
  });
  test('the three distances are one place', async () => {
    const mile = await generateStage(STRIPS[2]!); expect(mile.props).toEqual(stage.props); expect(mile.colliders).toEqual(stage.colliders); expect([...mile.road.halfL.slice(0, 50)]).toEqual([...stage.road.halfL.slice(0, 50)]);
  });
});
