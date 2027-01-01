import { afterAll, beforeAll, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { menuWords, spoken } from '../../src/shared/words.ts';
import { close, open, put } from './page.ts';
import type { StageSpec } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { BULLS } from '../../src/game/bull.ts';
import type { Survive } from '../../src/game/survive.ts';
import { ARENA_CSS, DodgeHUD, dodgeResult, RingDoor, RingHUD, ringResult } from '../../src/ui/arena.ts';
import { ShedScreen } from '../../src/ui/shed.ts';
import type { NavInput, StartOptions } from '../../src/ui/types.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);

test('one door in the shed lends a truck and stays shut in a race', () => {
  const settings = structuredClone(DEFAULTS), shed = new Shed(() => { throw new Error('closed'); });
  const starts: [StageSpec, StartOptions][] = [];
  let race = false, bound = false;
  const ctx = { host: { shed, purse: { has: () => false }, sound() {}, startStage(spec: StageSpec, options: StartOptions) { starts.push([spec, options]); } },
    device: 'keyboard', signs: 'letters', settings: () => settings, cars: () => ['pogo', 'stilts', 'sixpence', 'vesper', 'potato'], racing: () => race, bound: () => bound ? 'any' : null, press: (nav: NavInput) => screen.nav(nav) } as unknown as Ctx;
  const screen = new ShedScreen(ctx);
  screen.enter(); screen.refresh();
  const door = screen.el.querySelector<HTMLButtonElement>('.foc-ring-door')!;
  expect(door.hidden).toBeFalse(); expect(door.textContent).toContain('Q'); door.click();
  expect(screen.choosing).toBeTrue(); screen.nav('tabR'); screen.nav('ok');
  expect(starts[0][0].arena).toBe('points'); expect(starts[0][1].arena).toBe('pogo');
  expect(starts[0][1].arenaLook?.body).not.toBe('pickup');
  screen.leave(); screen.enter(); screen.nav('ok');
  expect(starts.pop()![1].arenaLook).toEqual(starts[0][1].arenaLook);
  screen.nav('down'); screen.nav('right'); screen.nav('right'); screen.nav('ok');
  expect(starts[1][0].arena).toBe('drive'); expect(starts[1][1].arena).toBe('vesper');
  screen.nav('right'); screen.nav('ok'); expect(starts[2][1].arena).toBe('potato');
  screen.nav('up'); screen.nav('ok'); expect(starts[3][1].arena).toBe('pogo');
  screen.nav('back'); expect(screen.choosing).toBeFalse();
  expect(settings.car).toBe(DEFAULTS.car); expect(shed.has('pogo')).toBeFalse();
  screen.leave(); race = true; screen.enter(); expect(door.hidden).toBeTrue(); screen.nav('tabL');
  screen.leave(); race = false; bound = true; screen.enter(); expect(door.hidden).toBeTrue(); screen.nav('tabL');
  expect(starts).toHaveLength(4);
  expect(settings).toEqual(DEFAULTS);
});

test('the count, the cups and the held bar follow the score, also after the bell and on a second go', () => {
  const hud = new RingHUD(), read = (selector: string) => hud.el.querySelector<HTMLElement>(selector)!;
  const zero = { score: 0, chain: 0, seconds: 90, gain: 0, held: false, bar: 0, roses: 0, cups: 0, highest: 0 };
  hud.frame(zero); expect(read('.ring-time').textContent).toBe('90'); expect(read('.ring-chain').hidden).toBeTrue();
  const board = { score: 62800, chain: 6, seconds: 4.12, gain: 390, held: true, bar: .25, roses: 21, cups: 2, highest: 8 };
  hud.frame(board);
  expect(read('.ring-time').textContent).toBe('5'); expect(read('.ring-chain').classList.contains('held')).toBeTrue();
  expect(read('.ring-roses b').textContent).toBe('21'); expect(read('.ring-roses small').textContent).toBe('62,800');
  expect(hud.el.querySelectorAll('.won')).toHaveLength(2); expect(read('.ring-chain b').textContent).toBe('×6');
  hud.frame({ ...board, seconds: 0, held: false }); expect(read('.ring-time').textContent).toBe('+');
  expect(read('.ring-chain').classList.contains('held')).toBeFalse();
  const result = ringResult({ ring: { ...board, best: 63600 }, record: false });
  expect(result.textContent).toContain('63,600'); expect(result.textContent).toContain('×8');
  hud.frame(zero); expect(read('.ring-roses b').textContent).toBe('0'); expect(hud.el.querySelectorAll('.won')).toHaveLength(0);
});

test('a circuit and its directions cannot cover the clock for points', () => {
  const hidden = ARENA_CSS.match(/\.foc-hud\.for-points :is\(([^)]+)\)\s*\{\s*display:\s*none/)![1].split(/,\s*/);
  for (const part of ['.foc-field', '.foc-msg', '.foc-hint']) expect(hidden).toContain(part);
});

test('the door lends an available truck when the last vehicle has gone', () => {
  const starts: StartOptions[] = [], cars = ['vesper'];
  const ctx = { host: { purse: { has: () => false }, sound() {}, startStage(_: StageSpec, o: StartOptions) { starts.push(o); } },
    device: 'keyboard', signs: 'letters', settings: () => DEFAULTS, cars: () => cars } as unknown as Ctx;
  const door = new RingDoor(ctx, () => {});
  door.open(); door.nav('down'); door.nav('right'); door.nav('right'); door.nav('ok');
  expect(starts[0].arena).toBe('vesper');
  cars.pop(); door.open(); door.nav('ok');
  expect(starts[1].arena).toBe('pogo');
});

test('the three games sound different even with the old menu recordings', () => {
  const book = JSON.parse(readFileSync('assets/audio/voices/rory/codriver.json', 'utf8'))['voice-words'];
  const has = (id: string) => !!book[id];
  const ctx = { host: { purse: { has: () => false }, sound() {} }, device: 'keyboard', signs: 'letters',
    settings: () => DEFAULTS, cars: () => ['pogo', 'vesper'] } as unknown as Ctx;
  const door = new RingDoor(ctx, () => {}); door.open();
  const heard = new Set<string>();
  for (const title of ['For points', 'Just drive', 'Dodge']) {
    expect(door.says()[0]).toBe(title);
    const lines = door.says().map(text => menuWords(text, has));
    expect(lines.every(line => line.length)).toBeTrue();
    heard.add(lines[0].join(' ')); door.nav('down');
  }
  expect(heard.size).toBe(3);
  for (const text of ['Back to the shed', 'Change truck', 'Change car', '2 trucks', '5 trucks']) expect(menuWords(text, has).length).toBeGreaterThan(0);
  expect(menuWords('For points', () => true)).toEqual(['for-points']);
  expect(spoken('For points', id => id === 'jumps' || id === 'slides')).toEqual([]);
});

test('Dodge borrows only closed cars and comes back to the same one', () => {
  const starts: [StageSpec, StartOptions][] = [];
  const ctx = { host: { purse: { has: () => false }, sound() {}, startStage(spec: StageSpec, o: StartOptions) { starts.push([spec, o]); } },
    device: 'touch', signs: 'letters', settings: () => DEFAULTS, cars: () => ['vesper', 'pogo', 'potato', 'tarn'],
    press: (nav: NavInput) => door.nav(nav) } as unknown as Ctx;
  const door = new RingDoor(ctx, () => {}); door.open();
  const modes = door.el.querySelectorAll<HTMLButtonElement>('.ring-modes button');
  modes[2].click(); expect(door.says()[0]).toBe('Dodge'); expect(door.el.textContent).toContain('25 seconds');
  for (let i = 0; i < 3; i++) { door.nav('ok'); door.nav('right'); }
  expect(starts.every(([spec]) => spec.arena === 'survive')).toBeTrue();
  expect(starts.map(([,o]) => o.arena)).toEqual(['vesper', 'tarn', 'vesper']);
  door.open(); door.nav('ok'); expect(starts[3][1].arena).toBe('tarn');
  modes[0].click(); door.nav('ok'); expect(starts[4][1].arena).toBe('pogo');
});

test('all the trucks behind the camera still get separate arrows above the touch controls', () => {
  const hud = new DodgeHUD(), arrows = BULLS.map(() => ({ x: 1, y: .27, angle: 2, edge: true, show: true }));
  const frame = { arrows, bulls: BULLS.map(() => ({ busy: true, stamp: .8 })), seconds: 22, roses: 1 } as unknown as Survive;
  for (const side of [1, -1]) for (const vertical of [true, false]) {
    for (const a of arrows) { a.x = vertical ? side : .03; a.y = vertical ? .27 : side; }
    hud.frame(frame, true);
    const signs = Array.from(hud.el.querySelectorAll<HTMLElement>('.dodge-arrow'));
    expect(signs).toHaveLength(BULLS.length);
    const places = signs.map(s => parseFloat(vertical ? s.style.top : s.style.left)).sort((a,b) => a-b);
    for (let i = 1; i < places.length; i++) expect(places[i] - places[i - 1]).toBeGreaterThan(vertical ? 12 : 6);
  }
});

test('the Dodge cups belong to the best round, even after losing the next one', () => {
  const run = { count: 1, won: true, roses: 2, best: 1, flowers: 3 };
  for (const [count, trophies] of [[1, 1], [2, 1], [3, 2], [4, 2], [5, 3]]) {
    const page = dodgeResult({ time: 25, record: true, dodge: { ...run, count, best: count } });
    expect(page.querySelectorAll('.dodge-line svg')).toHaveLength(count);
    expect(page.querySelectorAll('.ring-cups .won')).toHaveLength(trophies);
    expect(page.textContent).toContain('Made it!');
  }
  const lost = dodgeResult({ time: 7.63, record: false, dodge: { ...run, won: false, count: 4, best: 3 } });
  expect(lost.querySelectorAll('.ring-cups .won')).toHaveLength(2);
  expect(lost.textContent).toContain('Squashed!'); expect(lost.textContent).toContain('7.6 s');
});
