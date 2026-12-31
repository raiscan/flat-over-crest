/** For tests of a race together, seen from one of the two computers: the whole game with its real pages, and a table in this process. Only the picture, the sound and the making of a road are stand-ins. */
import { afterAll, afterEach, beforeAll, expect, spyOn } from 'bun:test';
import type { RivalFrame, SceneFrame, Settings, ShedCar, StageSpec } from '../../src/contracts.ts';
import { close, El, open, page, put } from '../ui/page.ts';
import * as audio from '../../src/audio/index.ts';
import * as gfx from '../../src/gfx/index.ts';
import { Duel } from '../../src/game/duel.ts';
import { startGame } from '../../src/game/index.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { makePreview } from '../../src/game/rules.ts';
import { Stages, type LoadedStage } from '../../src/game/stages.ts';
import * as files from '../../src/shared/files.ts';
import * as ui from '../../src/ui/index.ts';
import type { GameUI, UIHost } from '../../src/ui/types.ts';
import { fixture } from '../sim/fixture.ts';
import { STAGES } from '../../src/stage/index.ts';
import { direct } from '../../src/net/line.ts';
import { BUILD, village } from '../net/pretend.ts';

export const root = new El('div'), canvas = new El('canvas'), meta = new El('meta'), heard = { mate: '', crowd: 0 }, quiet: any = new Proxy({}, { get: (_, k) => k === 'update' ? (_: number, frame: { crowd: number }) => { heard.crowd = frame.crowd; } : k === 'setMate' ? (who: string) => { heard.mate = who; } : async () => {} });
/** the pictures: none on a page nobody looks at, as in a browser */
let running = true; const frames: ((at: number) => void)[] = []; export const nap = (ms: number) => Bun.sleep(ms);
beforeAll(() => { open(); put(later); void (async () => { while (running) { await nap(12); if (!page.hidden) for (const f of frames.splice(0)) f(performance.now()); } })(); });
/** how high the road of this stage lies: every stage has its own height */
export const height = (id: string) => 10 * (1 + STAGES.findIndex(s => s.id === id));
const roads = new Map<string, LoadedStage>(), road = (spec: StageSpec) => { let r = roads.get(spec.id); if (!r) { const f = fixture(0, () => height(spec.id), undefined, 400); f.stage.spec = spec; roads.set(spec.id, r = { stage: f.stage, ground: f.ground, preview: makePreview(f.stage.road, [], f.stage.medals) }); } return r; };
export const pages: GameUI[] = [], hosts: UIHost[] = [], build = ui.createUI;
const spies = [spyOn(files, 'expect').mockImplementation(() => {}), spyOn(files, 'tidy').mockImplementation(async () => {}), spyOn(files, 'fetchBytes').mockImplementation(async p => { throw new Error(`no ${p} here`); }),
  spyOn(ui, 'createUI').mockImplementation((...a) => { const p = build(...a); pages.push(p); hosts.push(a[1]); return p; }), spyOn(Stages.prototype, 'load').mockImplementation(async spec => { await nap(20); return road(spec); }), spyOn(Stages.prototype, 'preview').mockImplementation(async spec => road(spec).preview), spyOn(audio, 'createAudio').mockImplementation(() => quiet), spyOn(console, 'warn').mockImplementation(() => {}),
  spyOn(gfx, 'createWorld').mockImplementation((() => new Proxy(world, { get: (t: any, k) => k in t ? t[k] : async () => {} })) as any)];
/** the picture only takes notes */
export const world = { async park() {}, standing: null, scene: null as SceneFrame | null, looks: [] as (string | null)[], mates: [] as (string | undefined)[], applied: null as Settings | null, broken: false, stage: '', hold: null as Promise<void> | null,
  garage: () => false, idle() {}, resize() {}, resetCar() {}, thuds: [], drive(car: string | null) { world.driven = car; }, driven: null as string | null, expect() {}, fetchNext() {}, fetchCars() {}, frame(s: SceneFrame) { world.scene = { ...s }; }, apply(s: Settings) { world.applied = s; },
  get company() { return world.there; }, there: false, async load(s: { spec: StageSpec }) { world.stage = s.spec.id; }, async rival(look: Pick<RivalFrame, 'id' | 'mate'> | null) { world.looks.push(look && look.id); world.mates.push(look?.mate); world.there = false; if (!look) return; await world.hold; if (world.broken) throw new Error('no line'); world.there = true; } };

export const until = async (what: () => unknown, seconds = 4) => { const end = performance.now() + seconds * 1000; while (!what() && performance.now() < end) await nap(5); expect(!!what()).toBe(true); };
export const entry = { car: 'tarn', livery: { primary: '#ffffff', secondary: '#101010', accent: '#ff0000', number: 7, wrap: 'none' }, metal: 0, tyres: 'gravel', horn: 'own' } as const;
export const text = () => root.querySelectorAll('.is-in').map(e => e.textContent).join(' '), press = (label: string) => { const b = [...root.querySelectorAll('button'), ...root.querySelectorAll('.foc-item'), ...root.querySelectorAll('.foc-row')].filter(e => { let up: El | null = e; while (up && up !== root) up = up.parentNode; return !!up && !e.parentNode!.classList.contains('is-out'); }).find(e => (e.querySelector('.name') ?? e.children.at(-1) ?? e).textContent === label || e.textContent === label); if (!b) throw new Error(`nothing here says ${label}: ${root.textContent}`); b.click(); };
/** as the keyboard or the controller would */
export const key = (what: 'back' | 'start' | 'right' | 'way') => pages.at(-1)!.nav(what);
export let game: NonNullable<Window['game']>, other: Duel, off = 0, there: ReturnType<typeof village>;
/** the game with its pages, and somebody else in the same house */
export async function begin(lead = 300, build = BUILD) {
  for (const key of ['shed', 'purse', 'settings', 'records']) localStorage.removeItem(`foc.v1.${key}`); // everybody begins with nothing
  there = village(); off = 0; Object.assign(direct, there.exchange); put({ atHome: there.home(), location: { host: '', protocol: 'http:', search: '' } }); meta.setAttribute('content', BUILD);
  root.textContent = ''; Object.assign(world, { scene: null, looks: [], broken: false, hold: null }); startGame(); game = window.game!; await until(() => game.state.ready && root.kids.length > 3); (game.duel as any).o.lead = lead; // when we are the host
  localStorage.removeItem('foc.v1.name'); // it sits at another computer, and has a name of its own
  other = new Duel({ start() {}, off() { off++; }, changed() {} }, { home: there.home(), exchange: there.exchange, build, lead });
}
/** puts it into our shed: nobody drives what is not theirs */
export const bring = (id: ShedCar) => { game.shed.open(id); };
/** the other one hosts, and both sit at the table */
export async function meet(lead = 300) {
  await begin(lead); other.host(entry, false); await until(() => there.list().length); hosts.at(-1)!.party!.join(there.list()[0]!.id); await until(() => game.duel!.view().others.length && other.view().others.length && game.duel!.view().road);
}
/** both want to drive this one */
export async function off_we_go(stage: StageSpec = STAGES[1]!) { other.pick(stage); await until(() => game.duel!.view().road?.id === stage.id); game.duel!.ready(true); other.ready(true); await until(() => game.state.screen === 'loading' && other.racing); }
afterEach(() => { page.hidden = false; pages.at(-1)!.go('menu'); /* coins that are still being counted */ game.duel!.leave(); other?.leave(); frames.length = 0; });
afterAll(() => { running = false; for (const s of spies) s.mockRestore(); close(); });
page.querySelector = (q: string) => q === '#view' ? canvas : q === '#ui' ? root : q.startsWith('meta') ? meta : null; page.getElementById = () => null; page.createElement = ((make) => (t: string) => Object.assign(make(t), t === 'canvas' ? { width: 1, height: 1 } : {}))(page.createElement);
const later = { requestAnimationFrame: (f: (at: number) => void) => frames.push(f), Image: class { decode() { return Promise.resolve(); } } }; put(later);
