/**
 * The whole game with its real pages, without a picture and without sound, to be played with the keys by the tests beside this file.
 * `play.real`: the career's own roads instead of a straight one of four hundred metres. `play.fast`: the clock runs as fast as this machine can reckon.
 */
import { afterAll, beforeAll, beforeEach, expect, spyOn } from 'bun:test';
import { close, El, open, page, put } from '../ui/page.ts';
import type { SceneFrame, Settings, StageSpec } from '../../src/contracts.ts';
import * as audio from '../../src/audio/index.ts';
import * as gfx from '../../src/gfx/index.ts';
import { startGame } from '../../src/game/index.ts';
import { makePreview } from '../../src/game/rules.ts';
import { Stages, type LoadedStage } from '../../src/game/stages.ts';
import { ROADS } from '../../src/shared/career.ts';
import * as files from '../../src/shared/files.ts';
import { Rng } from '../../src/shared/rng.ts';
import { isStrip } from '../../src/shared/strip.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { TRACKS } from '../../src/stage/stages.ts';
import * as ui from '../../src/ui/index.ts';
import type { GameUI, NavInput, ResultsData, UIHost } from '../../src/ui/types.ts';
import { fixture } from '../sim/fixture.ts';

/** both off at the beginning of every test */
export const play = { real: false, fast: false };
export const root = new El('div'), canvas = new El('canvas'), nap = (ms: number) => Bun.sleep(ms), kept = new Map<string, string>(), frames: ((at: number) => void)[] = [];
/** what the browser has, as far as the game asks for it */
export const later = { addEventListener: (name: string, f: () => void) => { if (name === 'storage') elsewhere = f; }, navigator: { webdriver: true, userAgent: '' }, requestAnimationFrame: (f: (at: number) => void) => frames.push(f), Image: class { decode() { return Promise.resolve(); } }, localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } } };
/** something has been written in another window */ export let elsewhere = () => {};
let running = 0, chance = new Rng(1), at = 0, ahead = 0; export const errors: string[] = [], read: string[][] = [], results: ResultsData[] = [];
/** one of the career's roads as it is, the last one only: they are large */
let last: { id: string; road: LoadedStage } | null = null;
async function whole(spec: StageSpec): Promise<LoadedStage> { if (last?.id !== spec.id) { const stage = await generateStage(spec); last = { id: spec.id, road: { stage, ground: createGround(stage), preview: makePreview(stage.road, [], stage.medals) } }; } return last!.road; }
const roads = new Map<string, LoadedStage>(), road = (spec: StageSpec) => { let r = roads.get(spec.id); if (!r) { const f = fixture(0, undefined, undefined, 400); f.stage.spec = spec; f.stage.medals = { gold: 100, silver: 200, bronze: 300 }; roads.set(spec.id, r = { stage: f.stage, ground: f.ground, preview: makePreview(f.stage.road, [], f.stage.medals) }); } return r; };
const sounds: any = new Proxy({ read: (t: string[]) => { read.push(t); } } as any, { get: (t, k) => (k in t ? t[k] : async () => {}) }), hosts: UIHost[] = [], build = ui.createUI; export const pages: GameUI[] = [];
/** the picture only takes notes */
export const world = { standing: null, thuds: [], beside: null as { id: string } | null, get company() { return !!world.beside; }, rival: async (x: { id: string } | null) => { world.beside = x; }, rivals: async (all: readonly unknown[]) => all.map(() => true), scene: null as SceneFrame | null, applied: null as Settings | null, garage: () => false, idle() {}, resize() {}, resetCar() {}, drive() {}, expect() {}, fetchNext() {}, fetchCars() {}, frame(s: SceneFrame) { world.scene = { ...s, lights: { ...s.lights } }; }, apply(s: Settings) { world.applied = s; } };
const stand = () => [spyOn(files, 'expect').mockImplementation(() => {}), spyOn(files, 'tidy').mockImplementation(async () => {}), spyOn(files, 'fetchBytes').mockImplementation(async p => { throw new Error(`no ${p} here`); }), spyOn(Math, 'random').mockImplementation(() => chance.next()),
  spyOn(ui, 'createUI').mockImplementation((...a) => { const p = build(...a), go = p.go as (s: string, d?: unknown) => void; p.go = ((s: string, d?: unknown) => { if (s === 'results') results.push(d as ResultsData); go(s, d); }) as GameUI['go']; pages.push(p); hosts.push(a[1]); return p; }),
  spyOn(Stages.prototype, 'load').mockImplementation(async spec => { await nap(2); return spec.practice || isStrip(spec) || play.real && [...ROADS, ...TRACKS].some(r => r.id === spec.id) ? whole(spec) : road(spec); }), spyOn(Stages.prototype, 'preview').mockImplementation(async spec => road(spec).preview), spyOn(audio, 'createAudio').mockImplementation(() => sounds),
  spyOn(console, 'warn').mockImplementation(() => {}), spyOn(console, 'error').mockImplementation((...a: unknown[]) => { errors.push(a.map(x => (x instanceof Error ? x.stack : String(x))).join(' ')); }), spyOn(gfx, 'createWorld').mockImplementation((() => new Proxy(world, { get: (t: any, k) => (k in t ? t[k] : async () => {}) })) as any)];

export const until = async (what: () => unknown, seconds = 4) => { const end = performance.now() + seconds * 1000; while (!what() && performance.now() < end) await nap(2); expect(!!what()).toBe(true); };
export const key = (...keys: NavInput[]) => { for (const k of keys) pages.at(-1)!.nav(k); }, text = () => root.querySelectorAll('.is-in').map(e => e.textContent).join(' ');
/** what lies behind Race in the main menu */
const RACES = ['Rally', 'Rallycross', 'Rival', 'Career', 'Cups', 'Hill climb', 'Random stage', 'Garage'];
/** presses what is called like that; from the main menu through Race, and back again for what lies there */
export const press = (label: string): void => { if (screen() === 'menu' && RACES.includes(label)) push('Race'); else if (screen() === 'race' && !RACES.includes(label)) key('back'); push(label); };
const push = (label: string) => { const b = [...root.querySelectorAll('button'), ...root.querySelectorAll('.foc-item'), ...root.querySelectorAll('.foc-row')].filter(e => { let up: El | null = e; while (up && up !== root) { if (up.classList.contains('is-out')) return false; up = up.parentNode; } return !!up; }).find(e => e.textContent.replace(/^\d\d/, '').startsWith(label)); if (!b) throw new Error(`nothing here says ${label}: ${text()}`); b.click(); };
export let game: NonNullable<Window['game']>, host: UIHost;
export const screen = () => game.state.screen, others = () => JSON.stringify([...kept].filter(([k]) => k !== 'foc.v1.privateer').sort());

/** the game is opened, with whatever lies in the store */
export async function begin(): Promise<void> { frames.length = 0; root.textContent = ''; startGame(); game = window.game!; host = hosts.at(-1)!; await until(() => game.state.ready && root.kids.length > 3); }

/** Every file that plays calls this once, at its top: a hook counts only for the file that asks for it, and this one is read once however many files want it */
export function playHere(): void {
  let spies: ReturnType<typeof stand> = [], plain = {};
  beforeAll(() => {
    spies = stand(); open(); put(later); const { querySelector, getElementById, createElement: make } = page; plain = { querySelector, getElementById, createElement: make };
    page.querySelector = (q: string) => (q === '#view' ? canvas : q === '#ui' ? root : null); page.getElementById = () => null; page.createElement = (t: string) => Object.assign(make(t), t === 'canvas' ? { width: 1, height: 1 } : {});
    const mine = ++running; void (async () => { while (running === mine) { await nap(play.fast ? 0 : 3); if (running !== mine) break; for (let i = 0; i < (play.fast ? 90 : 1); i++) { if (play.fast) ahead = (at += 1000 / 30) - performance.now(); else at = performance.now() + ahead; for (const f of frames.splice(0)) f(at); } } })();
  });
  beforeEach(async () => { play.real = play.fast = false; kept.clear(); read.length = errors.length = results.length = 0; chance = new Rng(5); await begin(); host.setSettings({ ...host.getSettings(), help: 'full', asked: true }); pages.at(-1)!.go('menu'); });
  afterAll(() => { running++; for (const s of spies) s.mockRestore(); Object.assign(page, plain); close(); });
}

/** through the options and the sum */
export function switchOn(right = true): void {
  press('Options'); press('Game'); press('Grown-up career'); const [, a, b] = /(\d+) \+ (\d+) =/.exec(text())!; for (let i = 10; i < Number(a) + Number(b) - (right ? 0 : 1); i++) key('right'); key('ok'); key('back'); expect(screen()).toBe('menu');
}
/** out of an event of this career: it asks once more */
export const goHome = () => { press('Go home'); expect(screen()).toBe('pause'); press('Really go home?'); };
/** the cheapest car in the paper */
export function buy(): void { const { book } = host.privateer, asks = book.ads.map(a => a.ask); expect(book.buy(asks.indexOf(Math.min(...asks)))).toBe(true); }
/** a car and into the first test */
export async function toTheStart(): Promise<void> {
  const { book } = host.privateer; if (!book.motor) buy(); expect(book.enter('test', 'l1')).toBeTruthy(); host.privateer.drive(); await until(() => screen() === 'drive'); game.skipCountdown(); expect(game.state.phase).toBe('running');
}
