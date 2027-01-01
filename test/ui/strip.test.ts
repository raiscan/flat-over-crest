import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { CAR_SPEC, DRAGSTERS, HOUSE_CARS, type CarId, type Controls, type Ground, type StageData, type StageSpec } from '../../src/contracts.ts';
import { DragBook, FAIR, FuelBook, planFor, type DragCard, type Opponent } from '../../src/game/drag.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { StripFoe, StripRace, straight, stripAids, stripTuning } from '../../src/game/strip.ts';
import { dragMedals, dragPace, driverOf } from '../../src/shared/drag.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { STRIPS } from '../../src/shared/strip.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { TEAM, tuningFor } from '../../src/sim/tuning.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import type { Ctx, Plan } from '../../src/ui/core.ts';
import { SlipScreen, StripHud, StripsScreen } from '../../src/ui/strip.ts';
import type { HudFrame, StartOptions } from '../../src/ui/types.ts';

let stage: StageData, ground: Ground;
beforeAll(async () => { open(); stage = await generateStage(STRIPS[0]!); ground = createGround(stage); }); afterAll(close);

const HIDDEN = HOUSE_CARS.filter(id => CAR_SPEC[id].soon || id === 'moonster');
function hall(car: CarId = 'vesper', { known = (id: CarId) => !HIDDEN.includes(id), device = 'keyboard' }: { known?: (id: CarId) => boolean; device?: Ctx['device'] } = {}) {
  const kept = new Map<string, string>(), store = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }), drags = new DragBook(store), fuel = new FuelBook(store);
  const settings = { ...DEFAULTS, car }, starts: [string, StartOptions][] = [], plans: Plan[] = [], did: string[] = [];
  const host = { drags, fuel, seen: known, sound() {}, startStage: (spec: StageSpec, o: StartOptions) => { starts.push([spec.id, o]); }, retry: () => did.push('again'), quit: () => did.push('back'), watchReplay: () => did.push('film') };
  const ctx = { host, device, signs: 'letters', settings: () => settings, suit() {}, open: (s: string) => did.push('open ' + s), ready(p: Plan) { plans.push(p); p.go(); } } as unknown as Ctx;
  return { ctx, drags, fuel, settings, starts, plans, did };
}
const told = (page: { el: HTMLElement }) => (page.el as unknown as El).textContent;

describe('the page of the strip', () => {
  test('three distances, in the words the player reads, with the best run on each', () => {
    const { ctx, drags, settings } = hall(), page = new StripsScreen(ctx); drags.keep('vesper', false, STRIPS[0]!, { off: .1, start: 2, half: 8, time: 12.4567, speed: 55, perfect: 4, changes: 5 });
    settings.units = 'mph'; page.enter(); for (const word of ['Quarter mile', 'Half mile', 'One mile', '12.45']) expect(told(page)).toContain(word);
    settings.units = 'kmh'; page.enter(); for (const word of ['402 metres', '805 metres', '1,609 metres']) expect(told(page)).toContain(word); expect(told(page)).not.toContain('mile');
  });
  test('a fair race needs no choice; a chosen rival can get a head start or not', () => {
    const { ctx, starts, plans } = hall(), page = new StripsScreen(ctx); page.enter(); expect(told(page)).toContain('Fair race'); page.nav('ok'); expect(starts[0]).toEqual(['strip-1', { ghost: false, strip: { rival: 'fair', ahead: true } }]); expect(plans[0]!.against).toBeUndefined();
    page.nav('right'); do page.nav('tabR'); while (!told(page).includes(' before ')); const { rival } = (page.nav('ok'), starts[1]![1].strip as Opponent); expect(starts[1]![0]).toBe('strip-2'); expect(rival).not.toBe('fair'); expect(plans[1]!.against).toBe(CAR_SPEC[rival as CarId].name); expect(told(page)).toContain('Head start');
    page.nav('up'); page.nav('ok'); expect(starts[2]![1].strip).toEqual({ rival, ahead: false }); expect(told(page)).toContain('Both of you get the green light together.');
    page.nav('right'); page.nav('ok'); expect(starts[3]![0]).toBe('strip-4'); page.enter(); page.nav('ok'); expect(starts[4]![1].strip).toEqual({ rival, ahead: false }); // it stays chosen
  });
  test('the page promises the head start that there is', () => {
    const { ctx, starts, settings } = hall('kettle'), page = new StripsScreen(ctx); page.enter(); let said = 0;
    for (let i = 0; i < HOUSE_CARS.length + 1; i++) {
      page.nav('tabR'); page.nav('ok'); const want = starts.at(-1)![1].strip as Opponent, words = told(page); if (want.rival === 'fair') continue;
      const { wait } = planFor(want, driverOf(want.rival, () => 0), 'kettle', settings.real, STRIPS[0]!, undefined, 0, () => .5), n = Math.max(1, Math.round(Math.abs(wait)));
      if (Math.abs(wait) < .5) expect(words).toContain('just about as quick'); else { said++; expect(words).toContain(`${wait > 0 ? 'You start' : 'They start'} ${n} second${n > 1 ? 's' : ''} before`); }
    }
    expect(said).toBeGreaterThan(40);
  });
  test('the same machine in both lanes has its photograph twice', () => {
    const { ctx, starts } = hall(), page = new StripsScreen(ctx), photos = () => (page.el as unknown as El).querySelectorAll('.seat').map(s => s.kids[0]!.kids.length); page.enter(); expect(photos()).toEqual([1, 1]);
    do { page.nav('tabR'); page.nav('ok'); } while ((starts.at(-1)![1].strip as Opponent).rival !== 'vesper'); expect(photos()).toEqual([1, 1]);
  });
  test('a machine the player does not know about is not even offered', () => {
    const { ctx, starts } = hall(), page = new StripsScreen(ctx), offered = new Set<string>(); page.enter(); for (let i = 0; i < HOUSE_CARS.length + 7; i++) { page.nav('tabR'); page.nav('ok'); offered.add(String((starts.at(-1)![1].strip as Opponent).rival)); }
    expect(offered.size).toBe(HOUSE_CARS.length - HIDDEN.length + 1 + DRAGSTERS.length); for (const id of DRAGSTERS) expect(offered.has(id)).toBe(true); for (const id of HIDDEN) expect(offered.has(id)).toBe(false);
    const all = hall('vesper', { known: () => true }), open_ = new StripsScreen(all.ctx); open_.enter(); for (let i = 0; i < HOUSE_CARS.length + 7; i++) { open_.nav('tabR'); open_.nav('ok'); expect((all.starts.at(-1)![1].strip as Opponent).rival).not.toBe('moonster'); } // that one stays a surprise
  });
});

describe('a top fuel evening', () => {
  const evening = () => { const all = hall(), page = new StripsScreen(all.ctx); page.enter(); page.nav('left'); return { ...all, page }; };
  test('focus moves from Top fuel through the three distance cards', () => {
    const { page } = evening();
    const tiles = [...page.el.querySelectorAll('.foc-track')];
    expect(tiles).toHaveLength(4);
    for (const title of ['Top fuel', 'Quarter mile', 'Half mile', 'One mile']) {
      const picked = tiles.filter(tile => tile.classList.contains('is-focus'));
      expect(picked).toHaveLength(1);
      expect(picked[0]!.textContent).toContain(title);
      page.nav('right');
    }
  });
  test('the fourth tile lends one of four machines, and nobody has to choose a rival', () => {
    const { page, starts, plans } = evening(); for (const word of ['Top fuel', 'Long Story', 'Long Thong', 'Quarter mile', 'Half mile', 'One mile']) expect(told(page)).toContain(word);
    page.nav('ok'); expect(starts[0]).toEqual(['strip-1', { ghost: false, strip: { rival: 'flipflop', ahead: false, ride: 'longstory', round: 0 } }]); expect(plans).toEqual([]);
    page.nav('up'); page.nav('tabL'); page.nav('ok'); expect(starts[1]![1].strip).toEqual({ rival: 'longstory', ahead: false, ride: 'earlyriser', round: 0 });
    page.nav('right'); page.nav('ok'); expect(starts[2]![1].strip).toEqual({ rival: 'fair', ahead: true }); // the normal races are as they were
  });
  test('it goes on where it stopped, with longer and longer races', () => {
    const { page, fuel, starts } = evening(); fuel.enter('longstory', 0, true); page.enter(); expect(told(page)).toContain('Race 2 of 3'); page.nav('ok'); expect(starts[0]![0]).toBe('strip-2'); expect((starts[0]![1].strip as Opponent).rival).toBe('shedload');
    fuel.enter('longstory', 1, false); fuel.enter('longstory', 1, true); page.enter(); expect(told(page)).toContain('Race 3 of 3'); page.nav('ok'); expect(starts[1]![0]).toBe('strip-4'); expect((starts[1]![1].strip as Opponent).rival).toBe('earlyriser');
  });
});

/** a race on the real strip, and the screen in front of it */
function drive(device: Ctx['device'] = 'keyboard', { strict = false, aim = 14, id = 'vesper' as CarId } = {}) {
  const tuning = stripTuning(tuningFor(id, { ...TEAM, tyres: 'road' }), STRIPS[0]!), car = createVehicle(stage, ground, id, tuning); car.setAids(stripAids(LEVELS.strong));
  const race = new StripRace(stage, car, tuning, id, { strict, byHand: false }, new StripFoe(driverOf('biscuit', () => 0), stage, ground, { time: aim, react: .3, best: dragPace('biscuit', false, STRIPS[0]!)![1] }, false), 0, 0);
  const levers: boolean[] = [], hud = new StripHud(hall('vesper', { device }).ctx, now => levers.push(now)), el = hud.el as unknown as El, words: string[] = [], word = el.querySelector('.foc-word')!;
  const go = (hands: (c: Controls) => void, until: () => boolean) => {
    for (let i = 0; i < 9000 && !until(); i++) { const c = straight(car.state, 0, { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }); hands(c); race.step(1 / 120, c, []); hud.frame({ strip: race } as HudFrame); if (word.textContent && words.at(-1) !== word.textContent) words.push(word.textContent); }
    expect(until()).toBe(true);
  };
  hud.frame({ strip: race } as HudFrame); return { race, hud, el, go, words, levers, hint: () => el.querySelector('.foc-hold')!, tree: () => el.querySelectorAll('.lane').map(k => k.className), off: (q: string) => el.querySelector(q)!.classList.contains('off') };
}
const foot = (c: Controls) => { c.throttle = 1; };

describe('while driving', () => {
  test('the screen says what to do, from the line to the first gear', () => {
    const { race, go, hint, tree, off, el } = drive(); expect(el.textContent).toContain('You'); expect(el.textContent).toContain(race.rival!.who.name); expect(hint().textContent).toContain('Hold'); expect(tree()).toEqual(['lane n0', 'lane n0']);
    go(foot, () => race.now > 1); expect(hint().textContent).toBe('Wait for green'); expect(tree()).toEqual(['lane n1', 'lane n1']);
    go(c => { c.throttle = c.brake = 1; }, () => race.now > 1.1); expect(hint().textContent).toContain('Let go of'); expect(hint().textContent).toContain('on green');
    go(foot, () => race.now > race.mine.green + .01); expect(tree()).toEqual(['lane n5', 'lane n5']); expect(hint().textContent).toBe('Go! Go! Go!'); expect(off('.foc-shift')).toBe(true);
    go(foot, () => race.mine.away); expect(hint().classList.contains('off')).toBe(true); go(foot, () => race.now > race.mine.green + 1.5); expect(off('.foc-tree')).toBe(true); expect(off('.foc-shift')).toBe(false);
  });
  test('the light for the gears, a word for each change, and one for whoever is first', () => {
    const { race, go, words, levers, off } = drive(); go(c => { c.throttle = 1; c.shiftUp = race.mine.light === 4 && race.mine.revs >= 1; }, () => !!race.mine.time && race.over > .2);
    expect(words).toEqual(['Perfect!', 'You win!']); expect(levers).toContain(true); expect(levers.at(-1)).toBe(false); expect(off('.foc-shift')).toBe(true);
    const slow = drive('keyboard', { aim: 11 }); slow.go(foot, () => !!slow.race.mine.time && slow.race.over > .2); expect(slow.words).toEqual(['Late!', 'Second!']);
  });
  test('too soon is said at once, and nothing more at the end', () => {
    const { race, go, words, tree } = drive('keyboard', { strict: true }); go(c => { c.throttle = 1; c.brake = Number(race.now < race.mine.green - .2); }, () => race.mine.away); expect(words).toEqual(['Too soon!']); expect(tree()[0]).toBe('lane n6');
    go(foot, () => !!race.mine.time && race.over > .2); expect(words).not.toContain('You win!'); expect(words).not.toContain('Second!');
  });
  test('behind the line the player pulls the parachute, if there is one', () => {
    const { race, go, el, levers, off } = drive('keyboard', { id: 'longstory' }), ring = el.querySelector('.pull')!; expect(ring.textContent).toBe('SpaceParachute!'); go(foot, () => !!race.mine.time); expect(off('.pull')).toBe(false); expect(levers.at(-1)).toBe(true);
    go(c => { c.handbrake = 1; }, () => race.over > .1); expect(race.cord).toBe(true); expect(off('.pull')).toBe(true); expect(levers.at(-1)).toBe(false);
    const own = drive(); own.go(foot, () => own.race.over > .5); expect(own.off('.pull')).toBe(true);
  });
  test('the button is the one in the hand of the player', () => {
    expect(drive('keyboard').el.querySelector('.now')!.textContent).toBe('Space'); expect(drive('gamepad').el.querySelector('.now')!.textContent).toBe('A'); expect(drive('touch').el.querySelector('.now')!.textContent).toBe('');
    expect(drive('touch').hint().textContent).toContain('Hold'); expect(drive('gamepad').hint().textContent).toContain('RT');
  });
});

describe('the slip', () => {
  function print({ strict = false, early = false, aim = 14, against = FAIR as Opponent, evening = undefined as DragCard['evening'] } = {}) {
    const { race, go } = drive('keyboard', { strict, aim }), { ctx, did, starts } = hall(), page = new SlipScreen(ctx), medals = dragMedals('vesper', false, STRIPS[0]!);
    go(c => { c.throttle = 1; if (early) c.brake = Number(race.now < race.mine.green - .2); }, () => !!race.mine.time);
    const card: DragCard = { spec: STRIPS[0]!, car: 'vesper', real: false, race, against, medal: race.mine.soon ? null : race.mine.time <= medals.gold ? 'gold' : 'silver', before: null, record: true, evening }; page.show(card); page.enter();
    return { race, page, did, starts, more: () => { go(foot, () => !!race.rival!.lane.time); page.update(); } };
  }
  test('both columns, the other one as soon as they are home', () => {
    const { race, page, more } = print(); expect(told(page)).toContain('You beat ' + race.rival!.who.name + '!'); expect(told(page)).toContain('\u2026'); expect(told(page)).toContain('Quarter mile'); more(); expect(told(page)).not.toContain('\u2026');
    for (const row of ['Start', '20 metres', 'Halfway', 'Finish', 'Speed', 'Perfect gears']) expect(told(page)).toContain(row); expect(page.says()[0]).toContain('You beat');
  });
  test('whoever was quicker has won, and whoever left too soon has no medal', () => {
    const lost = print({ aim: 11 }); lost.more(); expect(told(lost.page)).toContain('was quicker'); expect(lost.page.says()[0]).toContain('was quicker');
    const soon = print({ strict: true, early: true }); expect(told(soon.page)).toContain('Too soon!'); expect(told(soon.page)).toContain('Wait for the green light.'); expect(told(soon.page)).toContain('No medal this time'); expect(told(soon.page)).toContain('\u2212'); expect((soon.page.el as unknown as El).querySelectorAll('.bad').length).toBe(1); expect(soon.page.says()[0]).toBe('Try again!');
  });
  test('in a top fuel evening a win leads to the next race, a defeat to the same one, and the last one to the cup', () => {
    const strip = (round: number): Opponent => ({ rival: 'flipflop', ahead: false, ride: 'longstory', round }), of = (round: number, won: boolean, cup: 0 | 2 = 0) => print({ against: strip(round), evening: { ride: 'longstory', round, won, lost: 1, cup } });
    const first = of(0, true); expect(told(first.page)).toContain('Race 1 of 3'); expect(told(first.page)).toContain('On to the half mile!'); first.page.nav('start'); expect(first.starts).toEqual([['strip-2', { ghost: false, strip: { rival: 'shedload', ahead: false, ride: 'longstory', round: 1 } }]]);
    expect(told(of(1, true).page)).toContain('On to the mile!');
    const lost = of(1, false); expect(told(lost.page)).toContain('Race again.'); lost.page.nav('ok'); expect(lost.did).toEqual(['again']);
    const last = of(2, true, 2); expect(told(last.page)).toContain('Silver cup!'); expect(last.page.says()).toContain('Silver cup!'); last.page.nav('ok'); expect(last.starts[0]![0]).toBe('strip-1');
  });
  test('again, the next rival, the film, and back to the strip', () => {
    const { page, did, starts } = print(); page.nav('ok'); page.nav('right'); page.nav('ok'); page.nav('right'); page.nav('ok'); page.nav('right'); page.nav('ok'); expect(did).toEqual(['again', 'film', 'back']); expect(starts).toEqual([['strip-1', { ghost: false, strip: FAIR }]]);
    const chosen = print({ against: { rival: 'biscuit', ahead: true } }); expect(told(chosen.page)).not.toContain('Next rival'); chosen.page.nav('back'); chosen.page.nav('start'); expect(chosen.did).toEqual(['back', 'again']);
  });
});
