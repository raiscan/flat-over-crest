import { afterAll, expect, mock, test } from 'bun:test';
import { Hit, type AudioFrame, type CarId, type RivalFrame, type StageSpec } from '../../src/contracts.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { rider } from '../../tools/climb.ts';
import { makePreview } from '../../src/game/rules.ts';
import { Stages } from '../../src/game/stages.ts';
import { limitOf } from '../../src/contracts.ts';
import { NOSE, noseKey } from '../../src/shared/nose.ts';
import { REAL_SILVER } from '../../src/shared/prizes.ts';
import { FOES } from '../../src/shared/foes.ts';
import { testStage } from '../../src/game/teststage.ts';
import { createGround, generateStage, stageById, STAGES } from '../../src/stage/index.ts';

// A race against the computer in the real game class, without a picture or a sound. race.test.ts runs this in a process of its own.
const g = globalThis as any, anything: any = new Proxy(() => {}, { get: (_, k) => k === 'then' || k === Symbol.toPrimitive ? undefined : anything, apply: () => anything, set: () => true });
const rest = (ms = 8) => new Promise(r => setTimeout(r, ms)), listeners = () => {}, kept = new Map<string, string>(), ears: Record<string, ((e: unknown) => void)[]> = {};
Object.assign(g, { window: g, document: { hidden: false, hasFocus: () => true, addEventListener: listeners, querySelector: (q: string) => q.startsWith('meta') ? null : anything }, addEventListener: (name: string, f: (e: unknown) => void) => { (ears[name] ??= []).push(f); }, innerWidth: 800, innerHeight: 600, devicePixelRatio: 1,
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } } });
let frame: (t: number) => void = () => {}, now = 0;
g.requestAnimationFrame = (f: (t: number) => void) => { if (f.name === 'frame') frame = f; else setTimeout(() => f(0), 0); return 0; };
g.fetch = () => new Promise(() => {}); console.warn = () => {}; const said: string[] = []; console.error = (...a: unknown[]) => { said.push(a.map(String).join(' ')); };

let page: any, results: any = null, info: any = null, hud: any = null; const rivals: (string | null)[] = [], shown: string[] = [], toasts: string[] = [], heard: string[] = []; /** what the sound gets with every picture */ let ear: ((f: AudioFrame) => void) | null = null; /** what the page does with a button of the controller */ let nav: ((way: string) => void) | null = null; /** the photograph over the road, and the card that has yet to draw what lies behind it */ let photo: string | null = null, drawn = () => {};
mock.module('../../src/ui/index.ts', () => ({ createUI: (_: unknown, on: any) => { page = on; return new Proxy({ ready: Promise.resolve(), typing: false, get screen() { return shown.at(-1); }, go: (s: string, d: any) => { shown.push(s); if (s === 'results') results = d; on.screenChanged(s); }, stageReady: (i: any) => { info = i; }, scenery: (stage: string | null) => { photo = stage; }, hud: (h: any) => { hud = { ...h }; }, nav: (way: string) => { nav?.(way); }, toast: (t: string) => { toasts.push(t); } } as any, { get: (o, k) => k in o ? o[k] : () => {} }); } }));
mock.module('../../src/audio/index.ts', () => ({ createAudio: () => new Proxy({ prepare: async () => {}, unlock: async () => {}, speak: (clips: string[]) => { heard.push(clips.join(' ')); }, update: (_: number, f: any) => { ear?.(f); } } as any, { get: (o, k) => k in o ? o[k] : () => {} }) }));
/** the last pictures: where the two cars were */
let other: RivalFrame | null = null, here = true, close = Infinity, /** nobody beside the drivers */ alone: boolean | undefined; /** what the picture was told about the longer way of a circuit */ const shut: boolean[] = [];
mock.module('../../src/gfx/index.ts', () => ({ createWorld: () => new Proxy({ prepare: async () => {}, carReady: async () => {}, rival: async (look: any) => { rivals.push(look?.id ?? null); }, rivals: async (looks: unknown[]) => looks.map(() => true), get company() { return here && rivals.at(-1) != null; }, standing: 'vesper', thuds: [], load: async () => {}, settled: () => new Promise<void>(ok => { drawn = ok; }), garage: () => false, shut: (it: boolean) => { shut.push(it); },
  frame: (scene: any) => { alone = scene.alone; other = scene.rival; if (other && scene.car) close = Math.min(close, Math.hypot(other.car.pos[0] - scene.car.pos[0], other.car.pos[2] - scene.car.pos[2])); } } as any, { get: (o, k) => k in o ? o[k] : () => {} }) }));
const base = testStage(); base.notes = []; base.splits = [300];
(Stages.prototype as any).generate = async function (spec: StageSpec) { const stage = spec.hill || spec.id === 'soggy-1' ? await generateStage(spec) : { ...base, spec }, made = { stage, ground: createGround(stage), preview: makePreview(stage.road, [], stage.medals) }; if (spec.id === 'glen-1') this.glen = made; return made; };

const key = (name: 'keydown' | 'keyup', ...codes: string[]) => codes.forEach(code => ears[name].forEach(f => f({ code, key: code, repeat: false, timeStamp: performance.now(), preventDefault() {}, stopImmediatePropagation() {} })));
const glen = STAGES[0]!, pictures = (n: number) => { for (let i = 0; i < n; i++) frame(now += 1000 / 60); }, until = (phase: string, most = 60 * 200) => { for (let i = 0; i < most && g.game.state.phase !== phase; i++) pictures(1); expect(g.game.state.phase).toBe(phase); };
const start = async (against?: string) => { page.startStage(glen, { ghost: false, against }); await rest(60); expect(shown.at(-1)).toBe('drive'); };
(await import('../../src/game/index.ts')).startGame(); await rest(60);
afterAll(() => { expect(said).toEqual([]); });

test('the photograph goes when the card has drawn the road behind it, and nothing of the film is missed', async () => {
  const at = () => g.game.state.scene.car.s; expect(photo).toBe('glen-1'); pictures(12); const s = at(); pictures(60); await rest(); expect(photo).toBe('glen-1'); expect(at()).toBe(s);
  drawn(); await rest(); expect(photo).toBeNull(); pictures(60); expect(at()).toBeGreaterThan(s);
});

test('a whole race: side by side at the start, a gap on the way, a result, coins and a film', async () => {
  const coins = page.purse.coins; await start('Dusty Road'); expect(rivals.at(-1)).toBe('vesper'); expect(info.against).toBe('Dusty Road'); expect(info.ghost).toBe(false);
  pictures(30); expect(other).not.toBeNull(); expect(alone).toBe(false); expect(close).toBeGreaterThan(2.2); expect(close).toBeLessThan(3.6); expect(hud.ghostGap).toBeNaN();
  g.game.drive('bot'); until('running'); pictures(600); expect(hud.ghostGap).not.toBeNaN(); expect(Math.abs(hud.ghostGap)).toBeLessThan(20); expect(hud.ghostS).toBeGreaterThan(20);
  until('finished'); expect(shown.at(-1)).toBe('results'); expect(results.rival.name).toBe('Dusty Road'); expect(results.rival.won).toBe(true); expect(results.reward.beaten).toBe(2); expect(page.purse.coins).toBeGreaterThanOrEqual(coins + 3);
  pictures(1200); expect(other!.car.s).toBeGreaterThan(base.road.length); expect(other!.car.speed).toBeLessThan(1); // it comes home too, and stops
  page.watchReplay(); pictures(5); expect(g.game.state.phase).toBe('replay'); expect(other!.car.s).toBeLessThan(20); pictures(900); expect(other!.car.s).toBeGreaterThan(60); page.replay({ type: 'exit' });
});

test('once more: the same one again, from the start; and whoever stands still loses', async () => {
  page.retry(); await rest(60); expect(info.against).toBe('Dusty Road'); g.game.drive({ steer: 0, throttle: 0, brake: 0, handbrake: 1, shiftUp: false, shiftDown: false }); until('running'); pictures(1500); expect(other!.car.s).toBeGreaterThan(80); expect(hud.ghostGap).toBeGreaterThan(5);
  g.game.teleport(base.road.length - 20); g.game.drive('bot'); until('finished', 60 * 60); expect(typeof results.rival.won).toBe('boolean');
});

test('the loading page goes when the card has drawn the start of the race', async () => {
  page.quit(); drawn(); await rest(); await start(); photo = 'the loading page'; pictures(2); await rest(); expect(photo).toBe('the loading page');
  drawn(); await rest(); expect(photo).toBeNull(); page.quit(); await rest();
});

test('without anybody to see there is no race, and in the menu nobody stands beside the car', async () => {
  page.quit(); await rest(); expect(rivals.at(-1)).toBeNull(); pictures(20); expect(other).toBeNull(); expect(Math.abs(g.game.state.car.d)).toBeLessThan(0.3);
  here = false; await start('Sid Ways'); expect(info.against).toBeUndefined(); g.game.drive('bot'); until('running'); pictures(30); expect(other).toBeNull(); page.quit(); await rest(); here = true;
  await start(); expect(info.against).toBeUndefined(); expect(rivals.at(-1)).toBeNull(); pictures(20); expect(other).toBeNull(); page.quit(); await rest();
});

test('what electric motors do and where the spoiler goes is heard on the road, in the film and from the other car', async () => {
  const drive = async (id: CarId, against?: string) => { page.purse.things.add(`car:${id}`); g.game.settings({ car: id }); await start(against); g.game.drive('bot'); until('running'); };
  const listen = (n: number) => { const got = { power: [] as number[], other: [] as number[], servo: [] as number[] }; ear = f => { got.power.push(f.car.power ?? NaN); got.other.push(f.rival?.car.power ?? NaN); if (f.servo !== got.servo.at(-1)) got.servo.push(f.servo!); }; pictures(n); ear = null; return got; };
  const film = (n: number) => { until('finished'); page.watchReplay(); const got = listen(n); page.replay({ type: 'exit' }); page.quit(); return got; };
  const dusty = FOES.find(f => f.name === 'Dusty Road')!, was = dusty.car; dusty.car = 'twostep'; await drive('twostep', 'Dusty Road');
  const same = (got: ReturnType<typeof listen>) => { for (const list of [got.power, got.other]) { expect(list.every(Number.isFinite)).toBe(true); expect(Math.max(...list)).toBeWithin(0.9, 1.001); expect(Math.min(...list)).toBeWithin(-1.001, -0.3); } expect(got.servo).toEqual([0]); };
  same(listen(900)); same(film(900)); dusty.car = was; await rest();
  const button = () => { g.game.drive({ throttle: 0.3, brake: 0, steer: 0, handbrake: 0, shiftUp: false, shiftDown: false, aero: true }); pictures(3); g.game.drive('bot'); };
  await drive('teatime'); const road = listen(400); expect(road.servo).toEqual([0]); expect(road.power.every(Number.isNaN)).toBe(true); // it never gets as fast as that here
  button(); expect(listen(120).servo).toEqual([1, 0]); expect(g.game.state.scene.car.blade).toBe(true); button(); expect(listen(120).servo).toEqual([-1, 0]); expect(film(900).servo).toEqual([0, 1, 0, -1, 0]); await rest();
  await drive('teatime'); g.game.state.car.vel[2] = -36; g.game.drive({ steer: 0, throttle: 0, brake: 1, handbrake: 0, shiftUp: false, shiftDown: false }); expect(listen(300).servo).toEqual([1, 0, -1, 0]); // by itself, there and back
  page.quit(); await rest(); g.game.settings({ real: true }); await drive('teatime'); expect(hud.rpmRedline).toBe(limitOf('teatime', true) - 600); expect(hud.rpmMax).toBe(7000); page.quit(); await rest(); g.game.settings({ real: false });
  await drive('vesper'); button(); expect(listen(60).servo).toEqual([0]); expect(g.game.state.scene.car.blade).toBeUndefined();
});

test('platinum remembers whether there were fans under the car that won it', async () => {
  // on a road as short as this every time is good enough
  const won = async (car: CarId) => { page.quit(); await rest(); page.purse.things.add(`car:${car}`); g.game.settings({ real: true, car }); page.startStage(STAGES[1]!, { ghost: false }); await rest(60); g.game.drive('bot'); until('finished'); const { platinum, fair, best } = JSON.parse(kept.get('foc.v1.records')!)['glen-2.real']; return { platinum: platinum > 0, fair, first: results.platinum.first, record: results.record, best: best === results.time }; };
  expect(await won('midge')).toEqual({ platinum: true, fair: false, first: true, record: true, best: true });
  expect(await won('pip')).toEqual({ platinum: true, fair: true, first: false, record: false, best: false }); // slower, and an honour all the same
  expect(await won('midge')).toMatchObject({ platinum: true, fair: true, first: false }); page.quit(); await rest(); g.game.settings({ real: false, car: 'vesper' });
});

test('real cars: both drive one, the time is kept beside the old one, and nobody changes engines on the way', async () => {
  page.quit(); await rest(); const stored = () => JSON.parse(kept.get('foc.v1.records')!), before = stored()['glen-1'], drive = async () => { await start('Sid Ways'); g.game.drive('bot'); until('running'); }; let most = 0, theirs = 0; const listen = (n: number) => { ear = f => { most = Math.max(most, f.car.rpm); theirs = Math.max(theirs, f.rival?.car.rpm ?? 0); }; pictures(n); ear = null; };
  g.game.settings({ real: true, car: 'vesper' }); expect(page.record('glen-1')).toEqual({ best: NaN, medal: before.medal, splits: [] }); await drive(); expect(info.record).toBeNull(); expect(hud.rpmRedline).toBe(limitOf('vesper', true) - 600);
  listen(300); g.game.settings({ real: false }); listen(300); expect(hud.rpmRedline).toBe(limitOf('vesper', true) - 600); expect(most).toBeWithin(5000, limitOf('vesper', true) + 1); expect(theirs).toBeWithin(5000, limitOf('lama', true) + 1); // the option waits for the next start
  until('finished'); expect(results.record).toBe(true); { const { gold, silver, bronze } = info.preview.medals; expect(results.medals).toEqual({ gold, silver: Math.min(silver, gold * REAL_SILVER), bronze }); } expect(results.previousBest).toBeNull(); expect(stored()['glen-1']).toEqual(before); expect(stored()['glen-1.real'].best).toBe(results.time); expect(page.record('glen-1').best).toBe(before.best); g.game.settings({ real: true }); expect(page.record('glen-1').best).toBe(results.time);
  page.career.enter(); g.game.settings({ real: true }); page.career.start(page.career.next); await rest(60); g.game.drive('bot'); until('running'); expect(hud.rpmRedline).toBe(limitOf(g.game.settings({}).car) - 600); page.quit(); await rest(); page.career.leave(); g.game.settings({ real: false });
});

test('from the heat to the final, and into the heat again, with a controller: its buttons come in the middle of a picture, and the sound never gets half a field', async () => {
  page.quit(); await rest(); const pad = { id: 'Xbox', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; Object.defineProperty(g.navigator, 'getGamepads', { value: () => [pad], configurable: true });
  let headless = 0, full = 0; ear = f => { const n = f.others?.length ?? 0; if (n && !f.rival) headless++; if (n === 3 && f.rival) full++; };
  const press = async (what: () => void) => { nav = way => { if (way === 'ok') { nav = null; what(); } }; pictures(2); pad.buttons[0] = { pressed: true, value: 1 }; pictures(1); expect(nav).toBeNull(); pad.buttons[0] = { pressed: false, value: 0 }; pictures(1); for (let i = 0; i < 100 && shown.at(-1) !== 'drive'; i++) await rest(20); expect(shown.at(-1)).toBe('drive'); };
  const home = () => { pictures(30); g.game.skipCountdown(); pictures(240); g.game.finish(); expect(shown.at(-1)).toBe('results'); pictures(30); };
  page.startStage(stageById('soggy-1')!, { ghost: false, cross: { heat: true, grid: 5 } }); for (let i = 0; i < 1000 && shown.at(-1) !== 'drive'; i++) await rest(20); expect(shown.at(-1)).toBe('drive'); toasts.length = 0; home(); expect(alone).toBe(true); expect(results.standing.heat).toBe(true);
  // one lap, the joker is shut, and nobody says a word about one that was not taken
  expect(g.game.state.length).toBe(1000); expect(hud.race).toMatchObject({ lap: 1, laps: 1, joker: null }); expect(shut.at(-1)).toBe(true); expect(info.roads.joker).toBeUndefined(); expect(results.penalty).toBe(0); expect(results.splits).toHaveLength(1); expect(toasts.join()).not.toMatch(/joker/i);
  await press(page.retry); home(); expect(results.standing.heat).toBe(true); expect(shut.at(-1)).toBe(true); await press(page.final); expect(shut.at(-1)).toBe(false); expect(g.game.state.length).toBe(4000); expect(info.roads.joker).toBeDefined(); home(); expect(results.standing.heat).toBe(false); expect(hud.race).toMatchObject({ laps: 4, joker: false }); expect(results.penalty).toBe(10);
  ear = null; Object.defineProperty(g.navigator, 'getGamepads', { value: () => [], configurable: true }); page.quit(); await rest(); expect(full).toBeGreaterThan(300); expect(headless).toBe(0); expect(g.game.state.error).toBeFalsy();
}, 60000);

test('play the whole fall straight away and take the next run on the same hill', async () => {
  page.quit(); await rest(); pictures(1); // let the menu see the last race's controller disconnect
  g.game.settings({ help: 'off', car: 'vesper' });
  await g.game.start('climb-sand'); until('running'); pictures(2);
  const state = g.game.state, ground = state.data, coins = page.purse.coins;
  expect(state.screen).toBe('drive'); expect(state.scene.hill).toBe('sand'); expect(hud.climbTry).toBe(1); expect(hud.climb.id).toBe('conker');
  const saved = new Map(kept);
  g.game.drive({ throttle: 1, brake: 0, steer: 0, handbrake: 0, shiftUp: false, shiftDown: false }); until('finished');
  const time = g.game.now(), mark = JSON.parse(kept.get('foc.v1.climb.2')!)['climb-sand'];
  expect(shown.at(-1)).toBe('hillScore'); expect(mark.time).toBeNull(); expect(mark.height).toBeGreaterThan(hud.climb.hill.bronze); expect(mark.height).toBeLessThan(hud.climb.hill.silver);
  page.watchReplay(); pictures(1);
  expect(state.phase).toBe('replay'); expect(state.replay.duration - time).toBeCloseTo(6, 1);
  page.replay({ type: 'seek', time: time + 3 }); pictures(2);
  expect(state.scene.car.shed[1]).toBeCloseTo(3, 1);
  page.replay({ type: 'exit' });
  page.retry(); pictures(1);
  expect(state.data).toBe(ground); expect(state.screen).toBe('drive'); expect(state.scene.car.s).toBeCloseTo(0, 2); expect(hud.climbTry).toBe(2);
  pictures(90); expect(state.scene.ghost).not.toBeNull(); expect(state.scene.hillMark.height).toBe(mark.height);
  // Fall with the bars turned, by keyboard. At the next gate they point ahead.
  g.game.drive(null); key('keydown', 'ArrowUp', 'ArrowLeft'); until('finished'); key('keyup', 'ArrowUp', 'ArrowLeft');
  page.retry(); pictures(60); expect(state.scene.car.s).toBeCloseTo(0, 2); expect(Math.abs(state.scene.car.quat[1])).toBeLessThan(1e-6);
  expect(page.purse.coins).toBe(coins);
  for (const [key, value] of saved) if (key !== 'foc.v1.climb.2') expect(kept.get(key), key).toBe(value);
  // Another unit is no reason to forget the help chosen for the hills.
  g.game.settings({ help: 'custom' }); page.hillBook.help = 'full'; g.game.settings({ aids: { ...g.game.settings({}).aids }, units: 'kmh' }); expect(page.hillBook.help).toBe('full');
  g.game.settings({ aids: { ...g.game.settings({}).aids, lane: 3 } }); expect(page.hillBook.help).toBeUndefined();
  page.quit(); await rest(); expect(shown.at(-1)).toBe('hills');
});

test('a fresh pair of pedals at the gate, even with a foot still down', async () => {
  g.game.shed.open('secondwind'); g.game.settings({ help: 'off', car: 'secondwind' });
  await g.game.start('climb-sand'); until('running'); pictures(2);
  const state = g.game.state, before = kept.get('foc.v1.climb.2');
  expect(hud.climb.id).toBe('secondwind');
  key('keydown', 'KeyS'); pictures(12);
  const first = [...state.car.shed];
  expect(first[0]).toBeGreaterThan(0); expect(first[2]).toBeGreaterThan(0);
  pictures(15); page.resetCar(); pictures(12); expect(state.car.shed).toEqual(first);
  key('keyup', 'KeyS'); page.resetCar(); pictures(12); expect(state.car.shed).toEqual([0, 0, 0, 0]);
  for (let i = 0; i < 24 && state.phase === 'running'; i++) {
    const foot = i % 2 ? 'ArrowUp' : 'KeyS';
    // Two short bursts leave air in the bag when the lip throws the rider.
    if (i === 10 || i === 16) key('keydown', 'KeyB');
    if (i === 12) key('keyup', 'KeyB');
    key('keydown', foot); pictures(36); key('keyup', foot);
    if (i === 10) expect(state.car.shed[3]).toBeGreaterThan(.5);
  }
  key('keyup', 'KeyB');
  expect(state.phase).toBe('finished'); expect(state.car.shed[1]).toBeGreaterThan(0);
  const fall = g.game.now(), point = state.car.shed.slice(2);
  expect(point[1]).toBeLessThan(-30);
  page.watchReplay(); page.replay({ type: 'step', seconds: 0 });
  page.replay({ type: 'seek', time: fall - .001 }); pictures(1);
  expect(state.scene.car.shed[1]).toBe(0); expect(state.scene.car.shed[3]).toBeGreaterThan(0);
  page.replay({ type: 'seek', time: fall + .001 }); pictures(1);
  expect(state.scene.car.shed[2]).toBeCloseTo(point[0], 4); expect(state.scene.car.shed[3]).toBeCloseTo(point[1], 4);
  page.replay({ type: 'exit' }); page.retry(); pictures(2);
  expect(state.car.shed).toEqual([0, 0, 0, 0]); expect(state.scene.ghost).toBeNull();
  expect(kept.get('foc.v1.climb.2')).toBe(before); page.quit(); await rest();
});

test('get over Hard Cheese, race back down and keep the two ghosts apart', async () => {
  page.quit(); await rest();
  g.game.settings({ help: 'medium', car: 'vesper' });
  const state = g.game.state, key = 'foc.v1.cheese';
  const upHill = rider(HILLS.find(h => h.hill === 'cheese')!, 'conker', 'exact', 'medium');
  g.game.drive(upHill.gate);
  await g.game.start('climb-cheese'); until('running'); pictures(60);
  expect(state.scene.cheese.down).toBeFalse();
  expect(page.hillBook.down.open).toBeFalse();
  for (let i = 0; i < 1320 && state.phase === 'running'; i++) {
    g.game.drive(upHill.ride(state.car)); pictures(3);
  }
  expect(state.phase).toBe('finished');
  const up = kept.get('foc.v1.climb.2')!;
  expect(JSON.parse(up)['climb-cheese'].height).toBe(64);
  expect(JSON.parse(kept.get(key)!).open).toBeTrue();
  g.game.settings({ help: 'full' });
  g.game.drive({ throttle: 1, brake: 0, steer: 0, handbrake: 0, shiftUp: false, shiftDown: false });
  page.startStage(state.stage, { ghost: true, bike: 'conker', down: true });
  for (let n = 0; n < 60 && shown.at(-1) !== 'drive'; n++) await rest();
  until('running'); pictures(60);
  expect(state.scene.cheese.down).toBeTrue();
  expect(state.scene.hillMark).toBeNull();
  expect(state.scene.ghost).toBeNull();
  until('finished');
  const best = JSON.parse(kept.get(key)!);
  expect(best.place).toBe(3);
  expect(best.fastest.time).toBeCloseTo(g.game.now(), 2);
  expect(kept.get('foc.v1.climb.2')).toBe(up);
  page.watchReplay(); pictures(1); page.replay({ type: 'seek', time: 2 }); pictures(2);
  expect(state.scene.cheese.tick).toBeGreaterThanOrEqual(240);
  expect(state.scene.cheese.tick).toBeLessThan(250);
  page.replay({ type: 'exit' }); page.retry(); pictures(216);
  expect(state.scene.ghost.pos[2]).toBeCloseTo(state.scene.car.pos[2], 0);
  expect(hud.ghostGap).toBeNaN();
  // Turn into the giant. Half a step before the fall the camera must still see a rider on the bike.
  page.retry();
  const hands = { throttle: 1, brake: 0, steer: -1, handbrake: 0, shiftUp: false, shiftDown: false };
  g.game.drive(hands); pictures(182); hands.steer = 0; until('finished');
  page.watchReplay(); page.replay({ type: 'step', seconds: 0 }); pictures(1);
  const fall = state.scene.reel.events.find((e: { event: { what?: string } }) => e.event.what === 'fall').time;
  page.replay({ type: 'seek', time: fall - 1 / 240 }); pictures(1);
  expect(state.scene.car.shed[1]).toBe(0);
  page.replay({ type: 'seek', time: fall }); pictures(1);
  const car = state.scene.car;
  expect(car.shed[1]).toBeGreaterThan(0);
  expect(car.shed[2]).toBeCloseTo(car.pos[0], 4); expect(car.shed[3]).toBeCloseTo(car.pos[2], 4);
  page.replay({ type: 'exit' });
  page.quit(); await rest();
}, 10000);

test('on the mountain road each machine races its own ghost, and again goes straight to the lights', async () => {
  page.quit(); await rest(); pictures(2);
  g.game.settings({ real: false, car: 'vesper' });
  const coins = page.purse.coins;
  await g.game.start(NOSE.id); until('running'); pictures(60); expect(info.ghost).toBe(false);
  g.game.finish(); pictures(1); expect(shown.at(-1)).toBe('results');
  expect(results.found).toBeUndefined(); expect(results.medal).toBe('gold'); expect(results.ascent.board).toHaveLength(8); expect(results.ascent.board[0].who).toBe(-1);
  expect(page.purse.coins).toBe(coins); expect(page.record(NOSE.id).best).toBe(results.time);
  expect(kept.has('foc.v1.ghost.' + noseKey('vesper'))).toBe(true);
  expect(JSON.parse(kept.get('foc.v1.ascent')!)[noseKey('vesper')].best).toBe(results.time);
  expect(kept.get('foc.v1.records') ?? '').not.toContain(noseKey('vesper'));
  const ground = g.game.state.data;
  page.retry(); expect(g.game.state.phase).toBe('countdown'); expect(g.game.state.data).toBe(ground);
  expect(info.ghost).toBe(true); expect(g.game.state.car.s).toBeCloseTo(0, 2);
  until('running'); pictures(6); expect(g.game.state.scene.ghost).not.toBeNull();
  toasts.length = 0; g.game.teleport(535); pictures(6);
  expect(toasts).not.toContain('The vines');
  page.quit(); await rest(); expect(shown.at(-1)).toBe('hills');
  for (const car of ['conker', 'daft', 'six', 'collie'] as const) {
    if (car === 'collie') g.game.shed.open(car); else page.purse.things.add('car:' + car);
    g.game.settings({ car }); await g.game.start(NOSE.id); until('running'); pictures(90);
    expect(info.ghost).toBe(false); expect(page.record(NOSE.id)).toBeNull();
    g.game.finish(); pictures(1);
    expect(info.preview.medals.gold).toBe(results.medals.gold); expect(info.preview.medals.silver).toBe(results.medals.silver);
    expect(results.ascent.car).toBe(car); expect(results.ascent.board).toHaveLength(8); expect(results.medal).toBe('gold');
    expect(kept.has('foc.v1.ghost.' + noseKey(car))).toBe(true);
    page.retry(); expect(info.ghost).toBe(true);
    page.quit(); await rest();
  }
  const best = kept.get('foc.v1.ascent');
  for (const car of ['stilts', 'pogo', 'sixpence', 'soletrader', 'secondwind'] as const) {
    g.game.shed.open(car); g.game.settings({ car });
    await g.game.start(NOSE.id); until('running'); pictures(20); g.game.finish(); pictures(1);
    expect(results.shed.car).toBe(car); expect(results.medal).toBeNull(); expect(results.ascent).toBeUndefined();
    expect(results.next).toBeNull(); expect(results.opened).toBeUndefined(); expect(kept.get('foc.v1.ascent')).toBe(best);
    page.quit(); await rest();
  }
  expect(page.purse.coins).toBe(coins);
  g.game.settings({ car: 'vesper', real: true }); await g.game.start(NOSE.id); expect(info.ghost).toBe(false);
  expect(page.record(NOSE.id).best).toBeNaN(); page.quit();
});

test('the mountain counts the tricks of a shed machine without giving out a key', async () => {
  page.quit(); await rest(); g.game.settings({ car: 'runnerbean', help: 'off' });
  await g.game.start(NOSE.id); g.game.skipCountdown();
  g.game.drive({ steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false, aero: true }); pictures(4);
  g.game.teleport(170); pictures(2);
  const van = g.game.state.scene.parked.car, speed = Math.sign(van.d) * 18, psi = base.road.psi[Math.round(van.s - base.road.s0)];
  g.game.teleport(van.s); g.game.state.car.vel[0] = speed * Math.cos(psi); g.game.state.car.vel[2] = -speed * Math.sin(psi); pictures(18);
  g.game.finish(); pictures(1);
  expect(results.shed.counts).toMatchObject({ mop: 1, tipped: 1 });
  expect(g.game.shed.has('royal')).toBe(false); expect(results.found).toBeUndefined();
  page.retry(); expect(g.game.shed.counts.size).toBe(0); page.quit(); await rest();
  // A fence right across the road for the machine that flattens things.
  const { road, colliders } = base, i = 200 - road.s0, x = road.x[i], z = road.z[i], c = Math.cos(road.psi[i]) * 3, q = Math.sin(road.psi[i]) * 3;
  colliders.segments = Float32Array.of(x - c, z + q, x + c, z - q, .05, road.y[i] + 1.1, Hit.Fence);
  g.game.shed.open('fishtank'); g.game.settings({ car: 'fishtank' }); await g.game.start(NOSE.id); g.game.skipCountdown(); colliders.segments = new Float32Array(0);
  g.game.teleport(170); g.game.drive('bot'); pictures(500); g.game.finish(); pictures(1);
  expect(results.shed.counts.knocks).toBeGreaterThan(0); expect(g.game.shed.knocks).toBe(0); page.quit();
});

test('a borrowed machine leaves no ghost behind on the next try', async () => {
  await rest(); g.game.lend('bog'); await g.game.start(NOSE.id); g.game.skipCountdown(); pictures(60);
  g.game.finish(); pictures(1);
  expect(page.record(NOSE.id)).toBeNull(); page.retry();
  expect(info.ghost).toBe(false); until('running'); pictures(3);
  expect(g.game.state.scene.ghost).toBeNull(); page.quit();
});
