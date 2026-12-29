import { bodyFor } from '../../src/gfx/monsters/rack.ts';
/** Two players, seen from one of the two computers: the whole game with its real pages and a real line to the table. Only the picture, the sound and the making of a road are stand-ins. */
import { afterAll, afterEach, beforeAll, expect, spyOn, test } from 'bun:test';
import { close, El, open, page, put } from '../ui/page.ts';
import { BIKES, CARS, CAR_SPEC, SHED, TRUCKS, type CarId, type RivalFrame, type SceneFrame, type Settings, type StageSpec } from '../../src/contracts.ts';
import { PRICE, WON, sold } from '../../src/shared/prizes.ts';
import * as audio from '../../src/audio/index.ts';
import * as gfx from '../../src/gfx/index.ts';
import { Duel } from '../../src/game/duel.ts';
import { startGame } from '../../src/game/index.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { makePreview } from '../../src/game/rules.ts';
import { Stages, type LoadedStage } from '../../src/game/stages.ts';
import * as files from '../../src/shared/files.ts';
import { mateOf } from '../../src/shared/onesies.ts';
import type { Purse } from '../../src/game/purse.ts';
import { STAGES, otherWay } from '../../src/stage/index.ts';
import * as ui from '../../src/ui/index.ts';
import type { GameUI, UIHost } from '../../src/ui/types.ts';
import { serve } from '../../tools/lan.ts';
import { Signal } from '../../src/net/wire.ts';
import { fixture, gas } from '../sim/fixture.ts';

const root = new El('div'), canvas = new El('canvas'), meta = new El('meta'), heard = { mate: '', crowd: 0 }, quiet: any = new Proxy({}, { get: (_, k) => k === 'update' ? (_: number, frame: { crowd: number }) => { heard.crowd = frame.crowd; } : k === 'setMate' ? (who: string) => { heard.mate = who; } : async () => {} });
/** the pictures: none on a page nobody looks at, as in a browser */
let running = true; const frames: ((at: number) => void)[] = []; const nap = (ms: number) => Bun.sleep(ms);
beforeAll(() => { open(); put(later); void (async () => { while (running) { await nap(12); if (!page.hidden) for (const f of frames.splice(0)) f(performance.now()); } })(); });
/** how high the road of this stage lies: every stage has its own height */
const height = (id: string) => 10 * (1 + STAGES.findIndex(s => s.id === id));
const roads = new Map<string, LoadedStage>(), road = (spec: StageSpec) => { let r = roads.get(spec.id); if (!r) { const f = fixture(0, () => height(spec.id), undefined, 400); f.stage.spec = spec; roads.set(spec.id, r = { stage: f.stage, ground: f.ground, preview: makePreview(f.stage.road, [], f.stage.medals) }); } return r; };
const pages: GameUI[] = [], hosts: UIHost[] = [], build = ui.createUI;
const spies = [spyOn(files, 'expect').mockImplementation(() => {}), spyOn(files, 'tidy').mockImplementation(async () => {}), spyOn(files, 'fetchBytes').mockImplementation(async p => { throw new Error(`no ${p} here`); }),
  spyOn(ui, 'createUI').mockImplementation((...a) => { const p = build(...a); pages.push(p); hosts.push(a[1]); return p; }), spyOn(Stages.prototype, 'load').mockImplementation(async spec => { await nap(20); return road(spec); }), spyOn(Stages.prototype, 'preview').mockImplementation(async spec => road(spec).preview), spyOn(audio, 'createAudio').mockImplementation(() => quiet), spyOn(console, 'warn').mockImplementation(() => {}),
  spyOn(gfx, 'createWorld').mockImplementation((() => new Proxy(world, { get: (t: any, k) => k in t ? t[k] : async () => {} })) as any)];
/** the picture only takes notes */
const world = { async park() {}, standing: null, scene: null as SceneFrame | null, looks: [] as (string | null)[], mates: [] as (string | undefined)[], applied: null as Settings | null, broken: false, stage: '', hold: null as Promise<void> | null,
  garage: () => false, idle() {}, resize() {}, resetCar() {}, thuds: [], drive(car: string | null) { world.driven = car; }, driven: null as string | null, expect() {}, fetchNext() {}, fetchCars() {}, frame(s: SceneFrame) { world.scene = { ...s }; }, apply(s: Settings) { world.applied = s; },
  get company() { return world.there; }, there: false, async load(s: { spec: StageSpec }) { world.stage = s.spec.id; }, async rival(look: Pick<RivalFrame, 'id' | 'mate'> | null) { world.looks.push(look && look.id); world.mates.push(look?.mate); world.there = false; if (!look) return; await world.hold; if (world.broken) throw new Error('no line'); world.there = true; } };

const until = async (what: () => unknown, seconds = 4) => { const end = performance.now() + seconds * 1000; while (!what() && performance.now() < end) await nap(5); expect(!!what()).toBe(true); };
const entry = { car: 'tarn', livery: { primary: '#ffffff', secondary: '#101010', accent: '#ff0000', number: 7, wrap: 'none' }, metal: 0, tyres: 'gravel', horn: 'own' } as const;
const text = () => root.querySelectorAll('.is-in').map(e => e.textContent).join(' '), press = (label: string) => { const b = [...root.querySelectorAll('button'), ...root.querySelectorAll('.foc-item'), ...root.querySelectorAll('.foc-row')].filter(e => { let up: El | null = e; while (up && up !== root) up = up.parentNode; return !!up && !e.parentNode!.classList.contains('is-out'); }).find(e => (e.querySelector('.name') ?? e.children.at(-1) ?? e).textContent === label || e.textContent === label); if (!b) throw new Error(`nothing here says ${label}: ${root.textContent}`); b.click(); };
/** as the keyboard or the controller would */
const key = (what: 'back' | 'start' | 'right') => pages.at(-1)!.nav(what);
let game: NonNullable<Window['game']>, table: ReturnType<typeof serve>, other: Duel, off = 0;
/** our page and somebody else, both at the table */
async function meet(lead = 300) {
  table = serve({ port: 0, dir: 'test', hostname: '127.0.0.1', lead }); off = 0; const host = `127.0.0.1:${table.server.port}`; put({ location: { host, protocol: 'http:' } }); (meta as any).content = `http://${host}`;
  root.textContent = ''; Object.assign(world, { scene: null, looks: [], broken: false, hold: null }); startGame(); game = window.game!; await until(() => game.state.ready && root.kids.length > 3);
  other = new Duel([], `ws://${host}/table`, { start() {}, off() { off++; }, changed() {} }); game.duel!.join({ ...entry, car: 'vesper' }); await until(() => game.duel!.view().line === 'on'); other.join(entry); await until(() => game.duel!.view().other && other.view().other);
}
/** both want to drive this one */
async function off_we_go(stage = STAGES[1]) { other.pick(stage); await until(() => game.duel!.view().stage?.id === stage.id); game.duel!.ready(true); other.ready(true); await until(() => game.state.screen === 'loading' && other.racing); }
afterEach(() => { page.hidden = false; pages.at(-1)!.go('menu'); /* coins that are still being counted */ game.duel!.leave(); other?.leave(); frames.length = 0; table.stop(); });
afterAll(() => { running = false; for (const s of spies) s.mockRestore(); close(); });
page.querySelector = (q: string) => q === '#view' ? canvas : q === '#ui' ? root : q.startsWith('meta') ? meta : null; page.getElementById = () => null; page.createElement = ((make) => (t: string) => Object.assign(make(t), t === 'canvas' ? { width: 1, height: 1 } : {}))(page.createElement);
const later = { requestAnimationFrame: (f: (at: number) => void) => frames.push(f), Image: class { decode() { return Promise.resolve(); } } }; put(later);

test('whoever waits for the other one can go back, and the page says how', async () => {
  await meet(); await off_we_go(); await until(() => text().includes('Waiting for the other player')); expect(game.state.screen).toBe('loading');
  press('Back'); expect(game.state.screen).toBe('two'); await until(() => off === 1); expect(game.duel!.racing).toBe(0);
}, 15_000);

test('a page nobody looks at loads on', async () => {
  await meet(); await off_we_go(); page.hidden = true; other.loaded(400); await until(() => other.called, 3);
  page.hidden = false; await until(() => game.state.phase === 'running');
}, 15_000);

test('the other one leaves while our stage is loading: our car stands on the road that is there now', async () => {
  await meet(); let go = () => {}; world.hold = new Promise(done => { go = done; }); await off_we_go(STAGES[2]); await until(() => world.looks.includes('tarn')); other.out(); await until(() => game.state.screen === 'two');
  go(); await nap(150); expect(game.state.stage!.id).toBe(world.stage); await until(() => world.scene?.car); expect(Math.abs(world.scene!.car!.pos[1] - height(world.stage))).toBeLessThan(2);
}, 15_000);

test('the car of the other one comes late: until then it is neither seen nor solid', async () => {
  await meet(); world.broken = true; await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  // it drives right through us
  const ghost = vehicleState(), at = performance.now(), here = [...game.state.car!.pos]; let seen = 0;
  for (let t = 0; t < 0.9; t = (performance.now() - at) / 1000) { ghost.pos[0] = here[0]; ghost.pos[1] = here[1]; ghost.pos[2] = here[2] + 9 - 20 * t; ghost.vel[2] = -20; other.send(ghost, performance.now(), 0); if (world.scene?.rival) seen++; await nap(8); }
  expect(game.duel!.shown).toBe(true); expect(seen).toBe(0); expect(Math.hypot(...game.state.car!.vel)).toBeLessThan(0.5);
  world.there = true; await until(() => { ghost.pos[0] += 0.001; other.send(ghost, performance.now(), 0); return world.scene?.rival; });
}, 20_000);

test('nobody changes cars in the middle of a race, whatever is wiped', async () => {
  await meet(); await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  key('start'); expect(game.state.screen).toBe('pause'); press('Options'); expect(game.state.screen).toBe('options'); press('Game'); expect(text()).toContain('Wipe everything'); expect(text()).not.toContain('Car and paint'); expect(text()).not.toContain('Real cars');
  // what wiping does when the car of this race was won or bought
  game.settings({ car: 'dorata' }); await nap(100); expect(other.table!.seats[0]!.entry.car).toBe('dorata'); expect(other.theirs!.car).toBe('vesper'); expect(game.duel!.theirCar).toBe('tarn');
  game.settings({ car: 'tarn' }); await nap(50); expect(game.duel!.theirs!.livery.primary).toBe('#ffffff'); // and nobody is painted over
  hosts.at(-1)!.resetProgress(); expect(world.driven).toBe('vesper');
  game.settings({ car: 'tarn' }); other.out(); await until(() => other.theirs!.car === 'tarn'); key('back'); press('Leave the stage'); expect(game.state.screen).toBe('two'); expect(world.driven).toBeNull();
}, 15_000);

test('a car picked while the start is on its way is for the next race: both computers know the same two', async () => {
  await meet(); pages.at(-1)!.go('two'); game.settings({ car: 'vesper' }); const duel = game.duel as any, late: unknown[][] = []; other.pick(STAGES[1]); await until(() => other.view().other?.car === 'vesper' && game.duel!.view().stage?.id === STAGES[1].id);
  duel.heard = (...said: unknown[]) => { late.push(said); }; // the line to us stands still
  duel.ready(true); await until(() => other.view().other?.ready); other.ready(true); await until(() => other.racing); game.settings({ car: 'fishtank' });
  delete duel.heard; for (const said of late) duel.heard(...said);
  await until(() => game.state.screen === 'loading'); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('vesper'); expect(game.settings({}).car).toBe('vesper'); expect(world.driven ?? world.applied!.car).toBe('vesper');
  game.finish(); await until(() => game.state.screen === 'two'); await nap(40); expect(world.driven ?? world.applied!.car).toBe('vesper'); /* the other one still drives, and ours rolls on as it is */ other.done(99); await until(() => other.view().other?.car === 'fishtank' && other.table!.phase === 'lobby'); expect(game.settings({}).car).toBe('fishtank');
  game.duel!.ready(true); other.ready(true); await until(() => game.state.screen === 'loading' && other.racing === 2); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('fishtank'); expect(world.driven ?? world.applied!.car).toBe('fishtank');
}, 15_000);

test('the line breaks just as a race starts, and we come back with another car: that one waits as well', async () => {
  await meet(); pages.at(-1)!.go('two'); game.settings({ car: 'vesper', real: false }); const duel = game.duel as any; other.pick(STAGES[1]); await until(() => other.view().other?.car === 'vesper' && game.duel!.view().stage?.id === STAGES[1].id);
  duel.heard = () => {}; duel.ready(true); await until(() => other.view().other?.ready); other.ready(true); await until(() => other.racing); // it starts, and nobody has told us
  duel.link.socket.close(); await until(() => duel.line === 'calling'); game.settings({ car: 'piggyback', real: true }); delete duel.heard;
  await until(() => game.state.screen === 'loading'); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('vesper'); expect(world.driven ?? world.applied!.car).toBe('vesper'); expect(game.duel!.real).toBe(other.real);
  other.out(); key('start'); press('Leave the stage'); expect(game.state.screen).toBe('two'); await until(() => other.view().other?.car === 'piggyback'); expect(game.settings({}).car).toBe('piggyback'); game.settings({ car: 'vesper', real: false });
}, 15_000);

test('both computers know whose onesie sits on whose shoulders', async () => {
  await meet(); pages.at(-1)!.go('two'); game.settings({ car: 'piggyback', coDriver: 'dai' }); await until(() => other.table!.seats[0]!.entry.mate === 'dai'); game.settings({ coDriver: 'off' }); await until(() => other.table!.seats[0]!.entry.mate === 'rory');
  other.look({ ...entry, car: 'piggyback', mate: 'gran' }); await until(() => game.duel!.view().other?.car === 'piggyback'); await off_we_go(); await until(() => world.mates.at(-1) === 'gran'); other.loaded(400); await until(() => game.state.phase === 'running');
  const them = vehicleState(); await until(() => { them.pos[0] += .001; other.send(them, performance.now(), 0); return world.scene?.rival; }); expect(world.scene!.rival!.mate).toBe('gran'); game.settings({ car: 'vesper', coDriver: 'rory' });
}, 15_000);

test('a co-driver changed during a race of two puts the new onesie on for the next one: the other computer has dressed the old one', async () => {
  await meet(); pages.at(-1)!.go('two'); game.settings({ car: 'piggyback', coDriver: 'dai' }); await until(() => other.view().other?.car === 'piggyback' && other.table!.seats[0]!.entry.mate === 'dai');
  const suits = () => [mateOf(world.applied!.coDriver), heard.mate, other.theirs!.mate], face = () => JSON.stringify(root.querySelectorAll('.foc-trick .foc-trick-pic').at(-1)!.kids.map(e => [...e.attrs]));
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running'); await nap(40); const dai = face(); expect(suits()).toEqual(['dai', 'dai', 'dai']);
  game.settings({ coDriver: 'gran' }); await nap(60); expect(game.settings({}).coDriver).toBe('gran'); expect(suits()).toEqual(['dai', 'dai', 'dai']); expect(face()).toBe(dai);
  other.out(); key('start'); press('Leave the stage'); await until(() => other.table!.seats[0]!.entry.mate === 'gran' && other.table!.phase === 'lobby' && game.duel!.view().phase === 'lobby'); expect(suits().slice(0, 2)).toEqual(['gran', 'gran']);
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running'); await nap(40); expect(suits()).toEqual(['gran', 'gran', 'gran']); expect(face()).not.toBe(dai); game.settings({ car: 'vesper', coDriver: 'rory' });
}, 15_000);

test('real cars: the page says so when the other one has picked the stage with them, and we get one too', async () => {
  await meet(); pages.at(-1)!.go('two'); await nap(50); const road = () => root.querySelectorAll('.road')[0].textContent; expect(game.settings({}).real).toBe(false);
  other.look({ ...entry, real: true }); other.pick(STAGES[3]!); await until(() => game.duel!.view().real); await nap(700); expect(road()).toContain('Real cars'); await off_we_go(STAGES[3]); expect(game.duel!.real).toBe(true); expect(other.real).toBe(true); other.loaded(400); await until(() => game.state.phase === 'running');
  other.out(); game.duel!.out(); other.look({ ...entry, real: undefined }); await until(() => !game.duel!.view().real);
}, 15_000);

test('home after the table was started again: nobody is said to have stopped who did not', async () => {
  await meet(); await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running'); const port = table.server.port!; table.stop(); await nap(100); table = serve({ port, dir: 'test', hostname: '127.0.0.1', lead: 300 });
  await until(() => game.duel!.view().line === 'on' && other.view().line === 'on' && game.duel!.view().other); game.finish(); await until(() => text().includes('You are home!')); expect(text()).not.toContain('stopped');
}, 15_000);

test('the other way needs both copies up to date, then the invitation brings both to the same start', async () => {
  await meet(); pages.at(-1)!.go('two'); const stage = otherWay(STAGES[2]!);
  game.duel!.look({ ...entry, car: 'vesper', ways: true }); other.pick(stage);
  await until(() => text().includes('Update the game on the other computer first')); expect(game.duel!.racing).toBe(0);
  other.look({ ...entry, ways: true }); await until(() => !game.duel!.view().old && !other.view().old);
  await off_we_go(stage); other.loaded(400); await until(() => game.state.phase === 'running'); expect(game.state.stage!.id).toBe(stage.id);
}, 15_000);

test('both choose a stage in the same moment: both pages end up with the one the table took', async () => {
  await meet(); pages.at(-1)!.go('two'); await nap(50); const name = () => root.querySelectorAll('.road')[0].querySelector('.name')!.textContent, ours = game.duel!.view().stage!;
  key('right'); await nap(60); expect(name()).not.toEndWith(ours.name); other.pick(STAGES[4]); await until(() => game.duel!.view().stage!.id === STAGES[4].id); await nap(700); expect(name()).toEndWith(STAGES[4].name);
}, 15_000);

test('a Runner Bean on the other computer can tip the van here without winning us a key', async () => {
  await meet(); other.look({ ...entry, car: 'runnerbean' }); await until(() => game.duel!.view().other?.car === 'runnerbean');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running' && !!world.scene?.parked);
  const bay = world.scene!.parked!.car, pos = [...bay.pos] as [number, number, number], them = vehicleState();
  expect(Math.abs(bay.quat[2])).toBeLessThan(.1); them.pos = [...pos]; them.s = bay.s; them.shed = [1, 0, 0, 0];
  await until(() => { other.send(them, performance.now(), 0); return world.scene?.rival?.id === 'runnerbean'; });
  other.event({ type: 'trick', what: 'tipped', pos, size: .65 });
  await until(() => { other.send(them, performance.now(), 0); return Math.abs(bay.quat[2]) > .65; });
  expect(world.scene!.rival!.id).toBe('runnerbean'); expect(game.shed.has('royal')).toBe(false);
}, 15_000);

test('a borrowed Fish Tank races a Couch Potato, sees it bounce and hands the keys back', async () => {
  await meet(); const ui = pages.at(-1)!, host = hosts.at(-1)!;
  ui.go('menu'); game.settings({ car: 'tarn' }); ui.go('two');
  const coins = host.purse.coins, before = structuredClone(host.record(STAGES[1]!.id)); game.settings({ car: 'fishtank' }); other.look({ ...entry, car: 'potato' });
  await until(() => other.view().other?.car === 'fishtank' && game.duel!.view().other?.car === 'potato');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('fishtank'); expect(game.duel!.theirCar).toBe('potato');
  const sofa = vehicleState(); sofa.shed = [.25, .5, .75, 1]; sofa.pos[2] = -50;
  await until(() => { other.send(sofa, performance.now(), 0); return world.scene?.rival?.car.shed?.[0] === .25; });
  expect(world.scene!.rival!.id).toBe('potato'); expect(world.scene!.rival!.car.shed).toEqual(sofa.shed);
  game.finish(); other.done(42); await until(() => game.state.screen === 'two' && other.table?.phase === 'lobby');
  expect(host.purse.coins).toBe(coins); expect(host.record(STAGES[1]!.id)).toEqual(before);
  press('Back'); expect(game.settings({}).car).toBe('tarn'); expect(game.shed.has('fishtank')).toBe(false); expect(game.shed.has('potato')).toBe(false);
}, 15_000);

test('an ordinary car can get a shove from the other player’s tank, so its time cannot count either', async () => {
  await meet(); const ui = pages.at(-1)!, host = hosts.at(-1)!;
  ui.go('menu'); game.settings({ car: 'tarn' }); ui.go('two'); game.settings({ car: 'tarn' }); other.look({ ...entry, car: 'fishtank' });
  await until(() => other.view().other?.car === 'tarn' && game.duel!.view().other?.car === 'fishtank');
  const book = () => [host.purse.coins, host.record(STAGES[1]!.id), localStorage.getItem('foc.v1.shed'), localStorage.getItem('foc.ui.tip')];
  const before = structuredClone(book());
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('tarn'); expect(game.duel!.theirCar).toBe('fishtank');
  game.finish(); other.done(42); await until(() => game.state.screen === 'two' && other.table?.phase === 'lobby');
  expect(book()).toEqual(before);
  press('Back'); expect(game.settings({}).car).toBe('tarn');
}, 15_000);

test('a motorbike on either side is a race like any other: the time counts', async () => {
  for (const [mine, theirs] of [['conker', 'potato'], ['conker', 'puddle'], ['tarn', 'puddle'], ['tarn', 'vesper']] as const) {
    await meet(); const ui = pages.at(-1)!, host = hosts.at(-1)!; host.resetProgress();
    ui.go('menu'); game.settings({ car: 'tarn' }); ui.go('two'); game.settings({ car: mine }); other.look({ ...entry, car: theirs });
    await until(() => other.view().other?.car === mine && game.duel!.view().other?.car === theirs);
    await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
    game.finish(); other.done(42); await until(() => game.state.screen === 'two' && other.table?.phase === 'lobby');
    expect(!!host.record(STAGES[1]!.id), `${mine} against ${theirs}`).toBe(theirs !== 'potato'); press('Back');
  }
}, 30_000);

test('every car is there to choose at the table, whatever has been won, and nobody takes it home', async () => {
  await meet(); const car = () => game.settings({}).car, ui = pages.at(-1)!, forSale = () => root.querySelectorAll('.foc-row').some(e => e.textContent.startsWith('Buy this ') && e.style.display !== 'none' && e.parentNode?.parentNode?.parentNode); ui.go('menu'); await nap(20); game.settings({ car: 'tarn' }); ui.go('two'); await until(() => other.view().other?.car === 'tarn');
  press('Car'); expect(game.state.screen).toBe('garage'); const seen = new Set<string>(); for (let i = 0; i < 90 && !seen.has(car()); i++) { seen.add(car()); expect(forSale()).toBe(false); key('right'); }
  expect([...seen].sort()).toEqual([...CARS, ...BIKES].filter(id => !CAR_SPEC[id].soon && !WON.has(`car:${id}`)).concat(SHED).sort());
  for (let i = 0; i < 90 && car() !== 'lama'; i++) key('right'); key('back'); expect(game.state.screen).toBe('two'); await until(() => other.view().other?.car === 'lama');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running'); expect(world.driven ?? world.applied!.car).toBe('lama'); expect(other.theirs!.car).toBe('lama');
  other.out(); key('start'); press('Leave the stage'); expect(game.state.screen).toBe('two'); expect(car()).toBe('lama');
  press('Back'); expect(game.state.screen).toBe('race'); expect(car()).toBe('tarn'); ui.go('garage'); expect(root.querySelectorAll('.foc-mark').length).toBeGreaterThan(0); const mine = new Set<string>(); for (let i = 0; i < 90 && !mine.has(car()); i++) { mine.add(car()); expect(forSale()).toBe(sold(car() as CarId)); key('right'); } /* at home again: what can be bought has its price, and what comes with a cup is a surprise */ expect([...mine]).toEqual([...mine].filter(id => sold(id as CarId) || !PRICE.has(`car:${id}`))); expect(mine.has('teatime')).toBe(true); expect(mine.has('lama')).toBe(false); for (let i = 0; i < 40 && car() !== 'teatime'; i++) key('right'); expect(forSale()).toBe(true); key('back'); expect(car()).toBe('tarn'); game.settings({ car: 'tarn' });
  ui.go('two'); expect(car()).toBe('lama'); press('Car'); for (let i = 0; i < 90 && car() !== 'pip'; i++) key('right'); expect(car()).toBe('pip'); key('back'); press('Back'); expect(car()).toBe('tarn');
}, 20_000);

test('the trucks in the garage: unseen, then Grandad and three with padlock and price, bought there; at the table only one\u2019s own', async () => {
  await meet(); const ui = pages.at(-1)!, { purse } = hosts.at(-1)!, own = purse as Purse, car = () => game.settings({}).car, seen = () => { const row = new Set<string>(); for (let i = 0; i < 90 && !row.has(car()); i++) { row.add(car()); key('right'); } return [...row].filter(id => (TRUCKS as readonly string[]).includes(id)); };
  const row = (name: string) => root.querySelectorAll('.is-in .foc-row').find(e => e.style.display !== 'none' && e.textContent.startsWith(name)); own.earn(60); const had = own.coins;
  ui.go('two'); press('Car'); expect(seen()).toEqual([]); key('back'); press('Back'); ui.go('garage'); expect(seen()).toEqual([]);
  own.give('grandad'); own.unwrapped('grandad'); ui.go('menu'); ui.go('garage'); expect(seen()).toEqual(['grandad', 'leek', 'millepiedi', 'kitchensink']);
  for (let i = 0; i < 90 && car() !== 'leek'; i++) key('right'); expect(row('Buy this truck')!.textContent).toContain('20 coins'); expect(row('Set up the truck')).toBeUndefined(); row('Buy this truck')!.click(); expect(own.owns('car:leek')).toBe(true); expect(own.coins).toBe(had - 20); expect(row('Buy this truck')).toBeUndefined(); expect(row('Set up the truck')).toBeDefined();
  key('right'); expect(car()).toBe('millepiedi'); key('back'); expect(car()).toBe('leek'); // whoever does not buy leaves with the last one of their own
  ui.go('shop'); expect(root.querySelectorAll('.is-in .foc-kit')[0]!.querySelectorAll('.foc-tile').filter(t => t.style.display !== 'none').length).toBe(1); expect(text()).not.toContain('undefined'); // nobody sells an engine for it
  for (const page of ['rwc', 'rxwc'] as const) { ui.go(page); expect(car()).not.toBe('leek'); ui.go('menu'); expect(car()).toBe('leek'); } // it waits outside
  game.settings({ car: 'tarn' }); ui.go('two'); press('Car'); expect(seen()).toEqual(['grandad', 'leek']); key('back'); press('Back');
}, 20_000);

test('the other Plinth brings its own reader, stride and breath to the table', async () => {
  await meet(); other.look({ ...entry, car: 'soletrader', mate: 'gran' });
  await until(() => game.duel!.view().other?.car === 'soletrader');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const them = vehicleState(); them.pos[2] = -10; them.shed = [.25, 3421.625, .125, -.5];
  await until(() => { other.send(them, performance.now(), 0); return world.scene?.rival?.car.shed?.[1] === 3421.625; });
  const guest = world.scene!.rival!;
  expect(guest.id).toBe('soletrader'); expect(guest.mate).toBe('gran'); expect(guest.car.shed).toEqual(them.shed);
  expect(game.shed.has('soletrader')).toBe(false);
}, 15_000);

test('two Pogos arrive with different bodies. A late change waits for the next race', async () => {
  await meet(); pages.at(-1)!.go('two');
  const change = (body: string) => {
    const { cars } = game.settings({});
    game.settings({ car: 'pogo', cars: { ...cars, pogo: { ...cars.pogo, body } } });
  };
  change('overbite');
  other.look({ ...entry, car: 'pogo', livery: { ...entry.livery, body: 'pickup' } });
  await until(() => game.duel!.theirs?.livery.body === 'pickup' && other.theirs?.livery.body === 'overbite');
  expect(text()).toContain('TWICE A DAY'); expect(text()).toContain('Pickup');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(world.applied!.cars.pogo.body).toBe('overbite');
  const truck = vehicleState(); truck.pos[2] = -26; truck.wheels[3].steer = -.125;
  await until(() => { other.send(truck, performance.now(), 0); return world.scene?.rival?.car.wheels[3].steer === -.125; });
  expect(world.scene!.rival!.livery.body).toBe('pickup');
  change('pickup'); await nap(40);
  expect(game.settings({}).cars.pogo.body).toBe('pickup'); expect(world.applied!.cars.pogo.body).toBe('overbite');
  expect(other.theirs!.livery.body).toBe('overbite');
  other.out(); key('start'); press('Leave the stage');
  await until(() => other.table!.seats[0]!.entry.livery.body === 'pickup' && other.table!.phase === 'lobby');
  expect(world.applied!.cars.pogo.body).toBe('pickup'); game.settings({ car: 'vesper' });
}, 15_000);

test('only the truck that brought the turbine has it, including the picture from the other seat', async () => {
  const jet = bodyFor('stilts', 'matador')!;
  expect(jet.jet).toBeTrue();
  await meet(); pages.at(-1)!.go('two');
  const { cars } = game.settings({});
  game.settings({ car: 'stilts', cars: { ...cars, stilts: { ...cars.stilts, body: 'pickup' } } });
  other.look({ ...entry, car: 'stilts', livery: { ...entry.livery, body: jet.id } });
  await until(() => game.duel!.theirs?.livery.body === jet.id && other.theirs?.livery.body === 'pickup');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const truck = vehicleState(); truck.pos[2] = -26; truck.shed = [.25, 3, 1, .75];
  await until(() => { other.send(truck, performance.now(), 0); return world.scene?.rival?.car.shed?.[2] === 1; });
  expect(world.scene!.rival!.livery.body).toBe(jet.id);
  expect(world.scene!.rival!.car.shed).toEqual(truck.shed);
  expect(world.applied!.cars.stilts.body).toBe('pickup');
  expect(game.state.car!.shed!.slice(2)).toEqual([0, 0]);
  other.out(); key('start'); press('Leave the stage'); press('Back');
  game.settings({ car: 'vesper' });
}, 15_000);

test('the crowd crosses the table, the flower stays with the driver', async () => {
  await meet(); pages.at(-1)!.go('two'); game.settings({ car: 'stilts' });
  await until(() => other.theirCar === 'stilts' || other.view().other?.car === 'stilts');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const them = vehicleState(); them.pos[2] = -181; them.pos[1] = height(STAGES[1]!.id);
  await until(() => { other.send(them, performance.now(), Signal.Cheer); return !!world.scene?.rival && heard.crowd === 1; });
  expect(game.shed.roses).toBe(0); expect(root.querySelector('.foc-ole')).toBeFalsy();
  await until(() => { other.send(them, performance.now(), 0); return heard.crowd < 1; });
  const car = game.state.car!;
  game.drive(gas()); car.vel[1] = 5; car.vel[2] = -28;
  await until(() => car.airTime > .08); game.drive({ ...gas(), aero: true });
  await until(() => game.shed.roses === 1);
  expect(root.querySelector('.foc-ole')?.textContent).toBe('OLÉ!');
  await until(() => { other.update(performance.now(), () => 0); return other.rival.signals & Signal.Cheer; });
  game.finish(); await until(() => game.state.screen === 'two' && text().includes('One rose.'));
  other.out(); press('Back');
}, 15_000);

test('a Matador on the other side of the table needs no shed body in its entry', async () => {
  await meet(); pages.at(-1)!.go('two');
  other.look({ ...entry, car: 'moonster' });
  await until(() => game.duel!.theirs?.car === 'moonster');
  expect(text()).toContain('Matador');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const truck = vehicleState(); truck.pos[2] = -26; truck.shed = [.125, .25, 1, .875];
  truck.wheels[2].steer = truck.wheels[3].steer = -.125;
  await until(() => { other.send(truck, performance.now(), 0); return world.scene?.rival?.car.shed?.[2] === 1; });
  const seen = world.scene!.rival!;
  expect(seen.id).toBe('moonster'); expect(seen.livery.body).toBeUndefined();
  expect(seen.car.shed).toEqual(truck.shed); expect(seen.car.wheels[3].steer).toBe(-.125);
  other.out(); key('start'); press('Leave the stage'); press('Back');
}, 15_000);
