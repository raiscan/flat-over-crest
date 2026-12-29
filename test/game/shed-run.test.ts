import { bodyFor } from '../../src/gfx/monsters/rack.ts';
/** Through the real game, including its pages, the finish line and the drivers in the other seats. Only the world, sound and road builder are stand-ins. */
import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { close, El, open, page, put } from '../ui/page.ts';
import { SHED, type StageSpec } from '../../src/contracts.ts';
import * as audio from '../../src/audio/index.ts';
import * as gfx from '../../src/gfx/index.ts';
import * as field from '../../src/game/field.ts';
import * as foe from '../../src/game/foe.ts';
import { GameInput } from '../../src/game/input.ts';
import { startGame } from '../../src/game/index.ts';
import { Stages } from '../../src/game/stages.ts';
import { makePreview } from '../../src/game/rules.ts';
import { FOES } from '../../src/shared/foes.ts';
import { PRICE, WON } from '../../src/shared/prizes.ts';
import { MOTORBIKES, forFun, inGarage } from '../../src/shared/shed.ts';
import * as files from '../../src/shared/files.ts';
import type { Purse } from '../../src/game/purse.ts';
import { randomStage, STAGES, TRACKS } from '../../src/stage/index.ts';
import * as ui from '../../src/ui/index.ts';
import { fixture, gas } from '../sim/fixture.ts';

const root = new El('div'), canvas = new El('canvas'), kept = new Map<string, string>();
const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) };
const quiet: any = new Proxy({ garage: () => false, thuds: [], company: true, rivals: async (cars: unknown[]) => cars.map(() => true) }, { get: (o: any, k) => o[k] ?? (async () => {}) });
let host: ui.UIHost, menus: ui.GameUI, game: NonNullable<Window['game']>, result: ui.ResultsData, info: ui.RaceInfo, frame: FrameRequestCallback, now = 0;
const pictures = (n: number) => { for (let i = 0; i < n; i++) frame(now += 100); };
const build = ui.createUI, road = (spec: StageSpec) => {
  const { stage, ground } = fixture(0, spec.id === 'downhill' ? s => -.08 * s : undefined, undefined, 400); stage.spec = spec; stage.medals = { gold: 25, silver: 30, bronze: 35 };
  if (spec === TRACKS[0]) { stage.road.lap = 100; stage.splits = [100, 200, 300]; }
  return { stage, ground, preview: makePreview(stage.road, stage.splits, stage.medals) };
};
const mercy = spyOn(foe, 'mercyFor'), temper = spyOn(field, 'temperFor');
const spies = [mercy, temper, spyOn(files, 'expect').mockImplementation(() => {}), spyOn(files, 'tidy').mockImplementation(async () => {}),
  spyOn(files, 'fetchBytes').mockImplementation(async () => { throw new Error('no pictures'); }), spyOn(audio, 'createAudio').mockImplementation(() => quiet), spyOn(gfx, 'createWorld').mockImplementation(() => quiet),
  spyOn(Stages.prototype, 'load').mockImplementation(async spec => road(spec)), spyOn(Stages.prototype, 'preview').mockImplementation(async spec => road(spec).preview),
  spyOn(ui, 'createUI').mockImplementation((el, h) => {
    host = h; menus = build(el, h); const { go, stageReady } = menus;
    menus.stageReady = i => { info = i; stageReady(i); };
    menus.go = ((s: ui.UIScreen, d: ui.ResultsData) => { if (s === 'results') result = d; Reflect.apply(go, menus, [s, d]); }) as ui.GameUI['go']; return menus;
  })];

const keyboard = new EventTarget();
function type(word: string) {
  for (const key of word) for (const kind of ['keydown', 'keyup'])
    keyboard.dispatchEvent(Object.assign(new Event(kind, { cancelable: true }), { key, code: 'Key' + key.toUpperCase() }));
}
const driving = async () => { for (let i = 0; i < 500 && game.state.screen !== 'drive'; i++) await Bun.sleep(2); expect(game.state.screen).toBe('drive'); };
beforeAll(async () => {
  open(); page.querySelector = (s: string) => s === '#ui' ? root : s === '#view' ? canvas : null;
  put({ localStorage: store, addEventListener: keyboard.addEventListener.bind(keyboard), removeEventListener: keyboard.removeEventListener.bind(keyboard),
    Image: class { async decode() {} }, requestAnimationFrame: (f: FrameRequestCallback) => { if (f.name === 'frame') frame = f; else setTimeout(() => f(0), 0); } });
  startGame(); game = window.game!; await menus.ready; game.shed.open('all'); game.settings({ coDriver: 'off' });
  await game.start('glen-1'); game.skipCountdown(); game.drive(gas()); pictures(20); game.finish(); host.quit();
  expect(kept.has('foc.v1.ghost.glen-1')).toBe(true); // something real to protect
});
afterAll(async () => { await Bun.sleep(1); menus.dispose(); for (const s of spies) s.mockRestore(); close(); });

const book = () => Object.fromEntries([...kept].filter(([k]) => k !== 'foc.v1.settings' && k !== 'foc.v1.shed'));
const FUN = SHED.filter(forFun), dice = randomStage('old socks', 'glen', 2400, .25);
for (const real of [false, true]) for (const car of FUN) test(`${car}, real cars ${real}: only the little book inside the shed changes`, async () => {
  const before = book();
  game.settings({ car, real });
  for (const kind of ['road', 'rival', 'dice', 'heat', 'final']) {
    const circuit = kind === 'heat' || kind === 'final', spec = circuit ? TRACKS[0]! : kind === 'dice' ? dice : STAGES[0]!;
    if (kind === 'final') host.final();
    else host.startStage(spec, { ghost: true, against: kind === 'rival' ? FOES[0]!.name : undefined, cross: circuit ? { heat: true, grid: 5 } : undefined });
    await driving(); expect(info.record).toBeNull(); expect(info.ghost).toBe(false); expect(info.dials!.car).toBe(car);
    expect(!!game.foe).toBe(kind === 'rival'); expect(game.field?.drivers.length ?? 0).toBe(circuit ? 4 : 0);
    game.skipCountdown(); game.drive(gas()); pictures(3); game.teleport(game.state.length - .3); game.state.car!.vel[2] = -15; pictures(2);
    expect(game.state.phase).toBe('finished'); expect(game.state.error).toBeNull(); expect(game.state.scene.ghost).toBeNull();
    expect(result.shed?.car).toBe(car); expect(result.standing?.heat).toBe(circuit ? kind === 'heat' : undefined); expect(!!result.rival).toBe(kind === 'rival');
    expect([result.medal, result.record, result.reward, result.next]).toEqual([null, false, null, null]);
    expect(root.querySelector('.foc-run')?.textContent).toContain('Just for fun'); expect(book()).toEqual(before);
    if (kind === 'road') { game.replay(); pictures(2); expect(game.state.phase).toBe('replay'); menus.nav('back'); expect(game.state.screen).toBe('results'); }
    if (kind !== 'heat') host.quit();
  }
  expect(game.shed.best(car, 'glen-1')).toBeGreaterThan(0); expect(game.shed.best(car, TRACKS[0]!.id + '.one')).toBeGreaterThan(0); expect(game.shed.best(car, TRACKS[0]!.id + '.heat')).toBeNull();
  expect(book()).toEqual(before);
});


test('the push bike shows the next shoe, counts a toot and gives the ordinary pedals back', async () => {
  game.settings({ car: 'secondwind', help: 'off' }); await game.start('glen-1'); game.skipCountdown();
  menus.setDevice('keyboard'); game.drive(gas(0)); pictures(2);
  const keys = () => root.querySelectorAll('.foc-pedals .foc-key').map(k => k.textContent);
  expect(keys()).toEqual(['S', '↑']); expect(root.querySelectorAll('.pedal .shoe')).toHaveLength(2);
  menus.setDevice('gamepad', 'shapes'); expect(keys()).toEqual(['L2', 'R2']);
  const next = () => root.querySelectorAll('.pedal').map(p => p.classList.contains('next'));
  menus.setDevice('touch'); expect(next()).toEqual([false, true]);
  game.drive(gas(0, 0, 1)); pictures(7); expect(next()).toEqual([true, false]);
  game.drive(gas()); pictures(7); expect(next()).toEqual([false, true]);
  game.drive({ ...gas(0), aero: true }); pictures(3);
  game.finish(); expect(result.shed?.counts.parp).toBe(1); host.quit();
  game.settings({ car: 'vesper', help: 'strong' }); await game.start('glen-1');
  expect(root.querySelector('.foc-pedals')).toBeNull(); expect(root.querySelector('.pedal')!.textContent).toBe('Go');
  menus.setDevice('keyboard'); host.quit();
});

test('the horn and the ring change hands and the first hint stays gone, even on a retry', async () => {
  game.settings({ car: 'fishtank', instruments: 'farm' }); await game.start('glen-1'); game.skipCountdown(); game.drive(null); pictures(3);
  const sign = () => root.querySelector('.foc-trick')!, word = () => sign().querySelector('b')!.textContent;
  expect(word()).toBe('Fire'); expect(sign().querySelector('.foc-key')!.textContent).toBe('B');
  menus.setDevice('gamepad', 'letters'); expect(sign().querySelector('.foc-key')!.textContent).toBe('RB');
  menus.setDevice('touch'); expect(root.querySelector('.hn .foc-trick')).toBe(sign());
  menus.touch.active = menus.touch.hornTap = true; pictures(9);
  expect(game.shed.counts.get('fire')).toBe(1); expect(word()).toBe(''); expect(game.shed.tried('fishtank')).toBe(true);
  const offset = () => Number(sign().querySelector('.ring circle')!.getAttribute('stroke-dashoffset'));
  expect(offset()).toBeGreaterThan(0); expect(offset()).toBeLessThan(100); pictures(26); expect(offset()).toBe(0);
  menus.setDevice('keyboard'); expect(root.querySelector('.foc-trick-seat .foc-trick')).toBe(sign());
  menus.photo(); expect(game.state.screen).toBe('photo'); menus.nav('back'); expect(game.state.screen).toBe('drive');
  host.resetCar(); pictures(1); game.finish(); expect(result.shed?.counts.fire).toBe(1);
  host.retry(); await driving(); expect(word()).toBe(''); expect(game.shed.counts.size).toBe(0); host.quit();
});

test('the first press clears the hint on shed bikes that can win medals', async () => {
  const word = () => root.querySelector('.foc-trick')!.querySelector('b')!.textContent;
  for (const [car, hint] of [['collie', 'Fetch'], ['buspass', 'Hare'], ['puddle', 'Wheelie']] as const) {
    game.settings({ car }); await game.start('glen-1'); game.skipCountdown(); game.drive(gas(0)); pictures(2);
    const before = Object.fromEntries(kept), key = 'foc.v1.shed', shed = JSON.parse(before[key]!);
    expect(word()).toBe(hint); expect(game.shed.tried(car)).toBeFalse();
    game.drive({ ...gas(0), aero: true }); pictures(4);
    expect(word()).toBe(''); expect(game.shed.tried(car)).toBeTrue();
    (shed.tried ??= []).push(car);
    expect(Object.fromEntries(kept)).toEqual({ ...before, [key]: JSON.stringify(shed) });
    host.retry(); await driving(); pictures(2); expect(word()).toBe(''); host.quit();
  }
});

test('the last car stands in at the shop and the championships, and both careers hand it back', () => {
  game.settings({ car: 'tarn' }); menus.go('ready'); menus.nav('tabL'); menus.nav('ok');
  expect(host.getSettings().car).toBe('runnerbean');
  const coat = structuredClone(host.getSettings().cars.runnerbean);
  for (const page of ['shop', 'rwc', 'rxwc', 'privateer', 'career'] as const) {
    menus.go(page);
    const id = host.getSettings().car;
    expect(SHED.some(c => c === id)).toBe(false);
    if (page === 'shop' || page === 'rwc') expect(id).toBe('tarn');
    if (page === 'career') {
      expect(host.career.cars().some(c => SHED.some(m => m === c))).toBe(false);
      expect(kept.get('foc.v1.career')).not.toContain('runnerbean');
    }
    menus.go('menu');
    if (menus.screen === 'prize') { for (const gift of host.purse.fresh) host.purse.unwrapped(gift); menus.go('menu'); }
    expect(host.getSettings().car, page + ' to ' + menus.screen).toBe('runnerbean'); expect(host.getSettings().cars.runnerbean).toEqual(coat);
  }
});

test('two sheets come off one at a time and the replay leaves them off', async () => {
  host.resetProgress(); expect(kept.has('foc.v1.shed')).toBe(false); expect(game.shed.has('fishtank')).toBe(false);
  game.shed.open('greatgrandad'); /* nobody is slower than a car that stands still */ game.settings({ car: 'runnerbean' }); await game.start('glen-1'); game.skipCountdown(); game.drive(null); pictures(108);
  expect(game.shed.has('potato')).toBe(true); expect(root.querySelector('.foc-toast')!.textContent).toContain('Couch Potato');
  game.finish(); expect(result.found).toEqual(['potato', 'margherita']);
  expect(root.querySelector('.foc-uncover .model')?.textContent).toBe('Couch Potato');
  menus.nav('ok'); expect(root.querySelector('.foc-uncover .model')?.textContent).toBe('Margherita');
  menus.nav('back'); expect(root.querySelector('.is-in .foc-run')?.textContent).toContain('New best for the Runner Bean');
  game.replay(); pictures(4); menus.nav('back'); expect(root.querySelector('.is-in .foc-run')).toBeTruthy();
  expect(game.settings({}).car).toBe('runnerbean');
  root.querySelectorAll('.is-in .foc-action').find(b => b.textContent === 'Another machine')!.click();
  expect(game.state.screen).toBe('shed'); menus.nav('right'); menus.nav('right'); menus.nav('ok');
  expect(game.settings({}).car).toBe('potato'); expect(game.state.screen).toBe('ready');
  menus.nav('ok'); await driving(); expect(game.state.stage?.id).toBe('glen-1'); host.quit();
});

test('the blue van stands apart from the race, falls once, and leaves the key with the driver through a replay', async () => {
  host.resetProgress(); game.settings({ car: 'runnerbean' }); await game.start('glen-1'); game.skipCountdown(); game.drive(gas(0)); pictures(3);
  const scene = game.state.scene, van = scene.parked!.car;
  expect(scene.rival).toBeNull(); expect(scene.others).toBeUndefined(); expect(game.shed.has('royal')).toBe(false);
  game.teleport(van.s); game.state.car!.vel[0] = Math.sign(van.d) * 9; pictures(16);
  expect(game.shed.has('royal')).toBe(true); expect(game.shed.counts.get('tipped')).toBe(1);
  expect(Math.abs(van.quat[2])).toBeGreaterThan(.65);
  game.finish(); expect(result.found).toContain('royal'); game.replay(); pictures(2);
  expect(Math.abs(van.quat[2])).toBeLessThan(.05); pictures(15);
  expect(Math.abs(van.quat[2])).toBeGreaterThan(.65); expect(game.shed.counts.get('tipped')).toBe(1);
  menus.nav('back'); host.quit(); expect(scene.parked).toBeNull();
});

test('even winning over and over teaches the other drivers nothing', () => {
  expect(mercy.mock.calls.length).toBe(2 * FUN.length); expect(temper.mock.calls.length).toBe(4 * FUN.length);
  for (const [, lost] of mercy.mock.calls) expect(lost).toBe(0);
  for (const [, beaten, form] of temper.mock.calls) expect([beaten, form]).toEqual([0, null]);
});

test('a heat has one lap, and its time is not held against one over three laps from before', async () => {
  game.shed.open('all'); const old = JSON.parse(kept.get('foc.v1.shed')!), key = 'potato/' + TRACKS[0]!.id; old.times[key + '.heat'] = 3.21; delete old.times[key + '.one']; kept.set('foc.v1.shed', JSON.stringify(old));
  game.settings({ car: 'potato' }); for (const before of [null, expect.any(Number)]) { host.startStage(TRACKS[0]!, { ghost: false, cross: { heat: true, grid: 5 } }); await driving(); expect(game.state.length).toBe(100); game.skipCountdown(); pictures(4); game.finish(); expect(result.standing?.heat).toBe(true); expect(result.penalty).toBe(0); expect(result.shed?.before ?? null).toEqual(before); }
  const now = JSON.parse(kept.get('foc.v1.shed')!).times; expect(now[key + '.heat']).toBe(3.21); expect(now[key + '.one']).toBeGreaterThan(0); expect(root.querySelector('.foc-run')?.textContent).toContain('Qualifying: one lap'); host.final(); await driving(); expect(game.state.length).toBe(400); host.quit();
});

test('another machine for the same circuit starts a new heat with four other cars', async () => {
  game.shed.open('all'); /* nothing to unveil at the finish */ game.settings({ car: 'potato' }); host.startStage(TRACKS[0]!, { ghost: false, cross: { heat: true, grid: 5 } });
  await driving(); game.skipCountdown(); pictures(4); game.finish();
  const click = (label: string) => root.querySelectorAll('.is-in .foc-action').find(b => b.textContent === label)!.click();
  click('Another machine'); expect(game.state.screen).toBe('shed'); menus.nav('left'); menus.nav('left'); menus.nav('ok');
  expect(game.settings({}).car).toBe('runnerbean'); expect(game.state.screen).toBe('ready');
  menus.nav('ok'); await driving(); expect(game.field?.drivers.length).toBe(4);
  game.skipCountdown(); pictures(4); game.finish(); expect(result.standing?.heat).toBe(true);
  click('Another circuit'); expect(game.state.screen).toBe('tracks'); host.quit();
});

test('a place won in the tank is no good to a real car: that one starts with a heat of its own', async () => {
  game.settings({ car: 'fishtank' }); host.startStage(TRACKS[0]!, { ghost: false, cross: { heat: true, grid: 5 } });
  await driving(); game.skipCountdown(); pictures(4); game.settings({ car: 'vesper' }); game.finish(); expect(result.shed?.car).toBe('fishtank');
  host.final(); await driving(); expect(info.dials!.car).toBe('vesper'); game.skipCountdown(); pictures(4); game.finish();
  expect(result.standing?.heat).toBe(true); host.final(); await driving(); game.skipCountdown(); pictures(4); expect(host.getSettings().car).toBe('vesper');
  host.quit();
  // the same when everything is wiped after the tank's own final, and that is driven again
  game.shed.open('all'); game.settings({ car: 'fishtank' }); host.startStage(TRACKS[0]!, { ghost: false, cross: { heat: true, grid: 5 } });
  await driving(); game.skipCountdown(); pictures(4); game.finish(); host.final(); await driving(); game.skipCountdown(); pictures(4); expect(info.dials!.car).toBe('fishtank'); game.finish(); expect(result.standing?.heat).toBe(false);
  host.resetProgress(); host.retry(); await driving(); expect(info.dials!.car).toBe('vesper'); game.skipCountdown(); pictures(4); game.finish(); expect(result.standing?.heat).toBe(true);
  host.quit();
});

/** over the line with a good time */
const home = () => { game.skipCountdown(); game.drive(gas()); pictures(3); game.teleport(game.state.length - .3); game.state.car!.vel[2] = -15; pictures(2); expect(game.state.phase).toBe('finished'); };
for (const car of MOTORBIKES) test(`${car}: a motorbike wins what a car wins, and keeps its own best time in the shed`, async () => {
  host.resetProgress(); game.shed.open('all'); const { purse } = host; if (inGarage(car)) { (purse as Purse).earn(20 + (PRICE.get(`car:${car}`) ?? 0)); if (WON.has(`car:${car}`)) (purse as Purse).give(car); else purse.buy(`car:${car}`); } game.settings({ car, real: false }); const ordinary = [game.settings({}).cars.vesper.fit.tyres];
  host.startStage(STAGES[0]!, { ghost: true }); await driving(); expect(info.record).toBeNull(); home();
  expect([result.medal, result.record, result.next?.id]).toEqual(['gold', true, STAGES[1]!.id]); expect(result.shed).toBeUndefined(); expect(result.bike?.car).toBe(car); expect(result.bike?.before).toBeNull();
  expect(result.car?.car).toBe(car); expect(result.car?.medal).toBe('gold'); expect(host.medals!.count(car)).toEqual([1, 0, 0]);
  expect(result.reward!.run).toBeGreaterThan(0); expect(result.reward!.car).toBeGreaterThan(0); expect(purse.coins).toBeGreaterThan(0);
  expect(host.record('glen-1')?.medal).toBe('gold'); expect(game.shed.best(car, 'glen-1')).toBeCloseTo(result.time, 1); expect(root.querySelector('.foc-run')).toBeFalsy();
  // again, against the ghost of the first run: the rider is on it
  host.retry(); await driving(); expect(info.record?.medal).toBe('gold'); expect(info.ghost).toBe(true); game.skipCountdown(); pictures(3);
  const ghost = game.state.scene.ghost!; expect(ghost.car).toBe(car); expect(ghost.shed).toHaveLength(4); host.quit();
  // a heat for the place on the grid, and a final with a cup
  host.startStage(TRACKS[0]!, { ghost: true, cross: { heat: true, grid: 5 } }); await driving(); home(); expect([result.standing?.heat, result.medal, result.record]).toEqual([true, null, false]);
  host.final(); await driving(); expect(info.dials!.car).toBe(car); home(); const place = result.standing!.place;
  expect([result.standing?.heat, result.medal]).toEqual([false, ([null, 'gold', 'silver', 'bronze'] as const)[place] ?? null]); expect(host.record(TRACKS[0]!.id)?.best).toBeGreaterThan(0);
  expect(game.settings({}).cars.vesper.fit.tyres).toBe(ordinary[0]!); host.quit();
});

test('after a gold on a motorbike a sofa on the same road still earns nothing, and drives without a ghost', async () => {
  game.settings({ car: 'potato' }); const before = book(); host.startStage(STAGES[0]!, { ghost: true }); await driving(); expect([info.record, info.ghost]).toEqual([null, false]); home();
  expect([result.medal, result.record, result.reward, result.bike]).toEqual([null, false, null, undefined]); expect(book()).toEqual(before); host.quit();
});

test('a place on the grid won on a motorbike holds for a car, and the other way round', async () => {
  game.settings({ car: 'puddle' }); host.startStage(TRACKS[0]!, { ghost: false, cross: { heat: true, grid: 5 } }); await driving(); home(); game.settings({ car: 'vesper' });
  host.final(); await driving(); expect(info.dials!.car).toBe('vesper'); game.skipCountdown(); game.finish(); expect(result.standing?.heat).toBe(false); host.quit();
});

const figures = () => root.querySelectorAll('.is-in .figure').map(f => [f.querySelector('b')!.textContent, f.querySelector('span')!.textContent]);

test('each bounce costs the sofa a handful of popcorn', async () => {
  game.shed.open('all'); game.settings({ car: 'potato' }); await game.start('glen-1'); game.skipCountdown();
  game.drive({ ...gas(0), aero: true }); pictures(2); game.drive(gas(0)); pictures(16); game.finish();
  expect(result.shed?.counts.bounce).toBe(1);
  expect(figures()).toEqual([['1', 'Bounce'], ['12', 'Bits of popcorn lost']]); host.quit();
});

test('the reel keeps the landing place of each pizza when winding back and forth', async () => {
  game.shed.open('all'); game.settings({ car: 'margherita' }); await game.start('glen-1'); game.skipCountdown();
  for (let i = 0; i < 2; i++) { game.drive({ ...gas(.4), aero: true }); pictures(1); game.drive(gas(.4)); pictures(30); }
  game.finish(); expect(result.bike?.counts.pizza).toBe(2);
  expect(root.querySelector('.foc-results')!.textContent).toContain('Pizzas tossed2'); game.replay(); pictures(2);
  const pizzas = () => game.state.scene.reel!.events!.filter(({ event: e }) => e.type === 'trick' && e.what === 'pizza');
  const landed = structuredClone(pizzas()); expect(landed).toHaveLength(2);
  for (const time of [5, .45, 3.8]) { host.replay({ type: 'seek', time }); pictures(1); expect(pizzas()).toEqual(landed); }
  menus.nav('back'); host.quit();
});

test('all of them still see the wrong way sign and can reset while the horn picture is up', async () => {
  game.shed.open('all');
  for (const car of SHED) {
    game.settings({ car }); await game.start('glen-1'); game.skipCountdown(); game.drive(gas(0)); game.teleport(150);
    const sign = root.querySelector('.wrong')!, trick = root.querySelector('.foc-trick')!;
    for (let i = 0; i < 25; i++) { game.state.car!.vel[2] = 12; pictures(1); }
    expect(sign.classList.contains('is-in'), car).toBe(true); expect(trick.parentNode).toBeTruthy();
    host.resetCar(); pictures(2); expect(sign.classList.contains('is-in'), car).toBe(false);
    expect(root.querySelector('.foc-trick')).toBe(trick); host.quit();
  }
});

test('from the menu to the shed, a nap and a fish, the finish and the replay, without writing in the book', async () => {
  host.resetProgress(); host.purse.unwrapGift?.(); game.settings({ car: 'vesper' }); menus.go('menu'); expect(menus.screen).toBe('menu');
  const click = (cls: string) => root.querySelector('.is-in .' + cls)!.click(), before = book();
  click('mine'); click('foc-shed-door'); type('mop');
  root.querySelectorAll('.is-in .tile').find(b => b.dataset.car === 'fishtank')!.click();
  click('foc-take'); menus.nav('ok'); expect(game.state.screen).toBe('garage');
  type('zoom'); type('blub'); expect(host.getSettings().car).toBe('fishtank'); menus.nav('back'); expect(game.state.screen).toBe('menu');
  for (const here of ['race', 'stages', 'ready'] as const) { menus.nav('ok'); expect(game.state.screen).toBe(here); }
  menus.nav('ok'); await driving(); expect(info.dials?.car).toBe('fishtank'); game.skipCountdown(); game.drive(null); pictures(108);
  expect(game.shed.has('potato')).toBe(true); menus.setDevice('touch'); menus.touch.active = menus.touch.hornTap = true; pictures(9);
  expect(game.shed.counts.get('fire')).toBe(1); host.resetCar(); menus.photo(); menus.nav('back');
  game.drive('bot'); pictures(24); expect(game.state.car!.s).toBeGreaterThan(5);
  game.finish(); menus.nav('back'); expect(root.querySelector('.is-in .foc-run')?.textContent).toContain('New best for the Fish Tank');
  expect(game.shed.best('fishtank', game.state.stage!.id)).toBeGreaterThan(0); game.replay(); pictures(2); menus.nav('back');
  expect(game.state.screen).toBe('results'); expect(book()).toEqual(before); host.quit();
});

test('ten actual horn presses in one ordinary run, even short taps, one per hold', async () => {
  host.resetProgress(); game.settings({ car: 'vesper' }); await game.start('glen-1'); game.drive(null);
  const tap = () => { type('b'); pictures(1); };
  tap(); game.skipCountdown(); pictures(1); expect(game.shed.counts.get('toots')).toBeUndefined();
  for (let i = 0; i < 8; i++) tap();
  expect(game.shed.counts.get('toots')).toBe(8);
  menus.nav('start'); host.retry(); await driving(); game.skipCountdown(); game.drive(null); pictures(2);
  for (let i = 0; i < 8; i++) tap();
  keyboard.dispatchEvent(Object.assign(new Event('keydown'), { key: 'b', code: 'KeyB' })); pictures(28);
  keyboard.dispatchEvent(Object.assign(new Event('keyup'), { key: 'b', code: 'KeyB' })); pictures(1);
  expect(game.shed.counts.get('toots')).toBe(9); expect(game.shed.has('piggyback')).toBe(false);
  type('l'); pictures(1); expect(game.shed.has('piggyback')).toBe(false);
  menus.touch.hornTap = true; pictures(3); expect(game.shed.has('piggyback')).toBe(true);
  game.finish(); expect(result.found).toContain('piggyback'); host.quit();
});

test('every word works without an extra press, even the P in mop', () => {
  host.resetProgress(); game.settings({ car: 'vesper' }); menus.go('garage'); menus.nav('tabL');
  for (const [i, word] of ['mop', 'tilt', 'boing', 'blub', 'zoom', 'yum', 'doze', 'beans', 'socks', 'choo', 'boot', 'oink'].entries()) {
    type(word); expect(game.state.screen).toBe('shed'); expect(game.shed.has(SHED[i])).toBe(true);
    expect(root.querySelector('.is-in .shelf .is-focus')?.dataset.car).toBe(SHED[i]);
  }
  menus.nav('back'); expect(game.state.screen).toBe('garage'); type('BLUB'); expect(game.settings({}).car).toBe('fishtank'); menus.nav('back');
});

test('the Sole Trader stays by the finish on a downhill while the results are up', async () => {
  host.resetProgress(); game.shed.open('all'); game.settings({ car: 'soletrader' });
  host.startStage({ ...STAGES[0]!, id: 'downhill' }, { ghost: false }); await driving(); home();
  const car = game.state.car!;
  expect(game.state.screen).toBe('results'); expect(car.speed).toBeGreaterThan(10); pictures(100);
  const stopped = car.s; pictures(100);
  expect(Math.abs(car.s - stopped)).toBeLessThan(.01); expect(Math.abs(car.speed)).toBe(0);
  host.quit();
});

test('both pedals after the lights earn the Plinth. The robot cannot do it for you', async () => {
  host.resetProgress(); game.settings({ car: 'vesper' }); await game.start('glen-1');
  const key = (code: string, down: boolean) => keyboard.dispatchEvent(Object.assign(new Event(down ? 'keydown' : 'keyup'), { key: code, code }));
  key('ArrowUp', true); key('ArrowDown', true); pictures(1);
  expect(game.shed.has('soletrader')).toBe(false);
  key('ArrowDown', false); game.skipCountdown(); game.drive(gas(1, 0, 1)); pictures(2);
  expect(game.shed.has('soletrader')).toBe(false);
  game.drive(null); pictures(2);
  expect(game.shed.has('soletrader')).toBe(false);
  key('ArrowDown', true); pictures(2); key('ArrowUp', false); key('ArrowDown', false);
  expect(game.shed.has('soletrader')).toBe(true);
  game.finish(); expect(result.found).toContain('soletrader'); host.quit();
});

test('the Plinth counts dashes and chalks up its own time. The record book stays shut', async () => {
  host.resetProgress(); menus.go('garage'); type('toes'); expect(game.settings({}).car).toBe('soletrader'); menus.nav('back');
  await game.start('glen-1'); game.skipCountdown(); game.drive(null); pictures(2);
  const before = book();
  type('b'); pictures(2); type('b'); pictures(2);
  expect(game.shed.counts.get('dash')).toBe(1);
  game.finish();
  expect(result.shed?.counts.dash).toBe(1); expect(game.shed.best('soletrader', 'glen-1')).toBeGreaterThan(0);
  expect(book()).toEqual(before); host.quit();
});

test('a rear steer tap on the road survives a rescue, goes on the film and starts off again on retry', async () => {
  game.shed.open('pogo'); menus.setDevice('keyboard');
  const { cars } = game.settings({});
  game.settings({ car: 'pogo', cars: { ...cars, pogo: { ...cars.pogo, body: 'overbite' } } });
  await game.start('glen-1'); game.drive(null); game.skipCountdown(); pictures(2);
  const lamp = () => root.querySelector('.foc-rear')!.classList.contains('working');
  const hold = (on: boolean) => keyboard.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { key: 'j', code: 'KeyJ' }));
  const axle = () => game.state.car!.wheels[2].steer;
  expect(lamp()).toBeFalse(); expect(axle()).toBe(0);
  type('l'); hold(true); pictures(4);
  expect(lamp()).toBeTrue(); expect(axle()).toBeCloseTo(11 * Math.PI / 180, 4);
  expect(game.state.car!.shed?.[1]).toBe(0);
  hold(false); pictures(3); expect(axle()).toBeCloseTo(0);
  host.resetCar(); pictures(3); expect(lamp()).toBeTrue();
  type('b'); pictures(7); expect(game.state.car!.shed?.[1]).toBeGreaterThan(0);
  game.finish(); game.replay(); pictures(1);
  const reel = game.state.scene.reel!, copy = structuredClone(game.state.scene.car!);
  expect(reel.events?.filter(e => e.event.type === 'trick')).toHaveLength(1);
  reel.sample(.53, copy); expect(copy.wheels[2].steer).toBeCloseTo(11 * Math.PI / 180, 4);
  menus.nav('back'); host.retry(); await driving(); game.skipCountdown(); game.drive(null); pictures(3);
  expect(lamp()).toBeFalse(); expect(axle()).toBe(0); expect(game.settings({}).cars.pogo.body).toBe('overbite');
  game.finish(); host.quit();
});

test('hold the horn to burn. The film keeps both readings, the record book stays as it was', async () => {
  (host.purse as Purse).give('moonster'); host.purse.unwrapped('moonster');
  const truck = bodyFor('stilts', 'matador')!, before = book();
  const hold = (on: boolean) => keyboard.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { key: 'b', code: 'KeyB' }));
  expect(truck.jet).toBeTrue();
  const hand = spyOn(GameInput.prototype, 'rumble').mockImplementation(() => {});
  try {
    game.shed.open('stilts'); menus.setDevice('keyboard');
    const { cars } = game.settings({});
    game.settings({ car: 'stilts', cars: { ...cars, stilts: { ...cars.stilts, body: truck.id } } });
    await game.start('glen-1'); game.drive(null); game.skipCountdown(); pictures(2);
    hold(true); pictures(12); hold(false); pictures(4);
    expect(game.state.car!.speed).toBeGreaterThan(4);
    expect(hand.mock.calls.filter(([push]) => push >= .65)).toHaveLength(1);
    expect(game.state.car!.shed![2]).toBe(0); expect(game.state.car!.shed![3]).toBeGreaterThan(.12);
    expect(game.state.scene.ghost).toBeFalsy();
    game.finish(); expect(result.shed?.jet).toBeTrue(); expect(result.shed?.counts.jack).toBe(1);
    game.replay(); pictures(1);
    const reel = game.state.scene.reel!, copy = structuredClone(game.state.scene.car!);
    reel.sample(.73, copy); expect(copy.shed![2]).toBe(1); expect(copy.shed![3]).toBeCloseTo(.1325, 1);
    reel.sample(1.53, copy); expect(copy.shed![2]).toBe(0); expect(copy.shed![3]).toBeGreaterThan(.12);
    expect(reel.events?.filter(e => e.event.type === 'trick')).toHaveLength(1);
    menus.nav('back'); host.quit();
    expect(book()).toEqual(before);
    game.settings({ car: 'stilts', cars: { ...cars, stilts: { ...cars.stilts, body: 'pickup' } } });
    await game.start('glen-1'); game.drive(null); game.skipCountdown(); pictures(2);
    hold(true); pictures(3); hold(false);
    expect(game.state.car!.shed!.slice(2)).toEqual([0, 0]);
    expect(game.state.car!.pos[1]).toBeGreaterThan(.45);
    game.finish(); expect(result.shed?.jet).toBeUndefined(); host.quit();
  } finally { hold(false); hand.mockRestore(); }
});

test('only the driver who just landed gets the flower, never the film or the rescue', async () => {
  const { cars } = game.settings({});
  game.shed.open('stilts');
  game.settings({ car: 'stilts', cars: { ...cars, stilts: { ...cars.stilts, body: 'pickup' } } });
  const ole = () => root.querySelector('.foc-ole')?.textContent;
  for (const saved of [true, false]) {
    await game.start('glen-1'); game.skipCountdown(); game.drive(gas()); pictures(3);
    const c = game.state.car!;
    c.vel[1] = 5; c.vel[2] = -28; pictures(2);
    expect(c.airTime).toBeGreaterThan(0);
    game.drive({ ...gas(), aero: true }); pictures(1); game.drive(gas());
    for (let i = 0; i < 24 && c.airTime; i++) pictures(1);
    expect(c.airTime).toBe(0); pictures(8); expect(ole()).toBeUndefined();
    if (saved) host.resetCar();
    pictures(4);
    if (saved) expect(ole()).toBeUndefined(); else expect(ole()).toBe('OLÉ!');
    game.finish(); expect(ole()).toBeUndefined();
    game.replay(); pictures(34); expect(ole()).toBeUndefined();
    menus.nav('back'); host.quit();
  }
});

test('two good jumps in a run get two cheers but the first rose stays in the tread', async () => {
  host.resetProgress(); game.shed.open('stilts'); game.settings({ car: 'stilts' });
  await game.start('glen-1'); game.skipCountdown(); game.drive(gas()); pictures(3);
  const c = game.state.car!;
  const jump = () => {
    c.vel[1] = 5; c.vel[2] = -28; pictures(2);
    game.drive({ ...gas(), aero: true }); pictures(1); game.drive(gas()); pictures(33);
    expect(root.querySelector('.foc-ole')?.textContent).toBe('OLÉ!');
    return game.state.scene.rose!;
  };
  const first = jump(), cheer = root.querySelector('.foc-ole');
  expect(first).toBeGreaterThan(1.32);
  pictures(24); expect(c.shed![1]).toBe(0);
  const second = jump();
  expect(root.querySelector('.foc-ole')).not.toBe(cheer);
  expect(second).toBeGreaterThan(first + 4);
  expect(game.shed.roses).toBe(1);
  game.finish(); game.replay(); pictures(1); expect(game.state.scene.rose).toBeUndefined(); menus.nav('back'); host.quit();
});

test('one rose per truck, kept even when the winning run stops short', async () => {
  host.resetProgress(); game.shed.open('all');
  for (const [body, expected] of [['pickup', 1], ['pickup', 'again'], ['hometime', 2], ['nobumping', 3], ['pickup', 'cheer']] as const) {
    const { cars } = game.settings({});
    game.settings({ car: 'stilts', cars: { ...cars, stilts: { ...cars.stilts, body } } });
    await game.start('glen-1'); game.skipCountdown(); game.drive(gas()); pictures(3);
    const c = game.state.car!; c.vel[1] = 5; c.vel[2] = -28; pictures(2);
    game.drive({ ...gas(), aero: true }); pictures(1); game.drive(gas()); pictures(27);
    expect(root.querySelector('.foc-ole')?.textContent).toBe('OLÉ!');
    expect(game.shed.rose).toBe(expected);
    if (expected === 3) {
      host.quit(); expect(game.shed.pending).toBeTrue(); expect(host.purse.owns('car:moonster')).toBeTrue();
      expect(host.purse.fresh).not.toContain('moonster'); game.shed.uncover(); continue;
    }
    game.finish();
    expect(result.rose).toBe(expected);
    const line = root.querySelector('.foc-run .foc-rose-line')?.textContent;
    expect(line).toContain('OLÉ!');
    if (expected === 'again') expect(line).toContain('already');
    if (expected === 'cheer') expect(line).toBe('OLÉ!');
    if (expected === 1 || expected === 2) expect(line).toContain(expected === 1 ? 'One rose.' : 'Two roses.');
    expect(line).not.toContain('different truck');
    host.quit();
  }
  expect(game.shed.roses).toBe(3);
});

test('a third rose kept through a retry has one unveiling, at the next finish or the shed door', async () => {
  for (const where of ['finish', 'shed'] as const) {
    host.resetProgress(); game.shed.open('all');
    for (const id of ['pogo', 'stilts', 'sixpence'] as const) game.shed.catchRose(id, 'pickup');
    (host.purse as Purse).roses();
    game.settings({ car: 'pogo' }); await game.start('glen-1'); game.skipCountdown();
    expect(game.shed.pending).toBeTrue();
    if (where === 'finish') { game.finish(); expect(game.state.screen).toBe('results'); }
    else { host.quit(); expect(game.shed.pending).toBeTrue(); menus.go('shed'); }
    expect(game.state.garage.shed?.red).toBeTrue(); expect(game.state.garage.shed?.pull).toBe(0);
    expect(game.settings({}).car).toBe('pogo');
    menus.nav('back'); expect(game.shed.pending).toBeFalse();
    if (where === 'finish') {
      expect(root.querySelector('.is-in .foc-run')).toBeTruthy();
      game.replay(); pictures(1); menus.nav('back');
      expect(root.querySelector('.is-in .foc-run')).toBeTruthy(); host.quit();
    } else { expect(menus.screen).toBe('shed'); menus.nav('back'); }
  }
});

test('the four letters do nothing before the first flower and never change the chosen car', () => {
  host.resetProgress(); game.settings({ car: 'vesper' }); menus.go('shed');
  type('rose'); expect(host.purse.owns('car:moonster')).toBeFalse();
  game.shed.catchRose('pogo', 'pickup'); type('rose');
  expect(host.purse.owns('car:moonster')).toBeTrue(); expect(game.state.garage.shed?.red).toBeTrue();
  menus.nav('back'); expect(game.settings({}).car).toBe('vesper');
  expect(game.shed.pending).toBeFalse(); menus.nav('back');
});

test('the garage Matador keeps its records and replay with the rear axle and the jet in use', async () => {
  (host.purse as Purse).give('moonster'); host.purse.unwrapped('moonster');
  const road = TRACKS[1]!, down = (on: boolean) => keyboard.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { key: 'j', code: 'KeyJ' }));
  game.settings({ car: 'moonster', real: false }); menus.setDevice('keyboard');
  await game.start(road.id); game.drive(null); game.skipCountdown(); pictures(2);
  expect(game.settings({}).car).toBe('moonster');
  expect(root.querySelector('.foc-rear')?.classList.contains('working')).toBeFalse();
  type('l'); down(true); type('b'); pictures(3); down(false);
  expect(root.querySelector('.foc-rear')?.classList.contains('working')).toBeTrue();
  expect(game.state.car!.wheels[2].steer).toBeCloseTo(11 * Math.PI / 180, 4);
  expect(game.state.car!.shed?.[2]).toBeGreaterThan(.25);
  pictures(16); game.finish();
  expect(result.shed).toBeUndefined(); expect(result.record).toBeTrue(); expect(result.medal).toBe('gold');
  game.replay(); pictures(1);
  const reel = game.state.scene.reel!, copy = structuredClone(game.state.scene.car!);
  expect(reel.events?.filter(e => e.event.type === 'trick')).toHaveLength(1);
  reel.sample(.43, copy); expect(copy.shed?.[2]).toBeGreaterThan(.25); expect(copy.wheels[2].steer).toBeGreaterThan(.16);
  menus.nav('back'); host.quit();
});

test('the garage truck can win a cheer with its jet. It already owns the prize', async () => {
  host.resetProgress();
  (host.purse as Purse).give('moonster'); host.purse.unwrapped('moonster');
  game.settings({ car: 'moonster' });
  await game.start('glen-1'); game.skipCountdown(); game.drive(gas()); pictures(3);
  const c = game.state.car!;
  c.vel[1] = 5; c.vel[2] = -28; pictures(2); expect(c.airTime).toBeGreaterThan(0);
  game.drive({ ...gas(), aero: true }); pictures(1); game.drive(gas()); pictures(32);
  expect(root.querySelector('.foc-ole')?.textContent).toBe('OLÉ!');
  expect(game.shed.rose).toBe('cheer'); expect(game.shed.roses).toBe(0);
  expect(game.state.scene.rose).toBeGreaterThan(1.32);
  game.finish(); expect(result.rose).toBe('cheer'); expect(result.shed).toBeUndefined();
  expect(game.shed.pending).toBeFalse(); host.quit();
});

// Keep this last. A trial disables saving until the whole page is loaded again.
test('a trial truck can do its trick but cannot bring a flower home', async () => {
  host.resetProgress(); game.lend('stilts');
  await game.start('glen-1'); game.skipCountdown(); game.drive(gas()); pictures(3);
  const before = kept.get('foc.v1.shed'), c = game.state.car!;
  c.vel[1] = 5; c.vel[2] = -28; pictures(2);
  expect(c.airTime).toBeGreaterThan(0);
  game.drive({ ...gas(), aero: true }); pictures(1); game.drive(gas()); pictures(27);
  expect(c.shed![1]).toBeGreaterThan(0); expect(root.querySelector('.foc-ole')).toBeNull();
  game.finish(); expect(result.rose).toBeUndefined();
  expect(game.shed.roses).toBe(0); expect(kept.get('foc.v1.shed')).toBe(before);
  host.quit();
});
