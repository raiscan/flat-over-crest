import { afterAll, beforeEach, expect, mock, test } from 'bun:test';
import type { StageData, StageSpec } from '../../src/contracts.ts';
import { makePreview } from '../../src/game/rules.ts';
import { Stages } from '../../src/game/stages.ts';
import { Overtaken } from '../../src/shared/files.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { NOSE } from '../../src/shared/nose.ts';
import { testStage } from '../../src/game/teststage.ts';
import { createGround, STAGES } from '../../src/stage/index.ts';

// The real game class between a page, a picture and a sound that only take notes. start.test.ts runs this in a process of its own.
const g = globalThis as any, anything: any = new Proxy(() => {}, { get: (_, k) => k === 'then' || k === Symbol.toPrimitive ? undefined : anything, apply: () => anything, set: () => true });
/** in small steps: on a busy computer one long timer would come back before the game's own short ones have had their turns */ const rest = async (ms = 8) => { while (ms-- > 0) await new Promise(r => setTimeout(r, 1)); }, listeners = () => {};
let canvas: EventTarget;
Object.assign(g, { window: g, document: { hidden: false, hasFocus: () => true, addEventListener: listeners, querySelector: (q: string) => q.startsWith('meta') ? null : q === '#view' ? canvas : anything }, addEventListener: listeners, innerWidth: 800, innerHeight: 600, devicePixelRatio: 1, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
g.requestAnimationFrame = (f: (t: number) => void) => { if (f.name !== 'frame') setTimeout(() => f(0), 0); return 0; }; // pictures are not drawn, only waited for
g.fetch = () => new Promise(() => {}); console.warn = () => {}; const said: string[] = []; console.error = (...a: unknown[]) => { said.push(a.map(String).join(' ')); };

let bar: [number, string][] = [], page: any, toasts: string[] = [], shown: string[] = [];
mock.module('../../src/ui/index.ts', () => ({ createUI: (_: unknown, on: any) => { page = on; return new Proxy({ ready: Promise.resolve(), go: (s: string) => { shown.push(s); on.screenChanged(s); }, loadingProgress: (d: number, l: string) => { bar.push([d, l]); }, toast: (t: string) => { toasts.push(t); } } as any, { get: (o, k) => k in o ? o[k] : anything }); } }));
mock.module('../../src/audio/index.ts', () => ({ createAudio: () => new Proxy({ prepare: async () => {}, unlock: async () => {} } as any, { get: (o, k) => k in o ? o[k] : () => {} }) }));
/** what the picture side is doing, by hand */
interface Making { spec: StageSpec; say(done: number, label: string): void; done(): void; fail(e: Error): void; over: boolean }
let drawing: Making[] = [], making: Making[] = []; const log: string[] = [];
const job = (list: Making[], spec: StageSpec, say: Making['say'], result: unknown) => new Promise<any>((ok, bad) => { const m: Making = { spec, say, over: false, done: () => { m.over = true; ok(result); }, fail: e => { m.over = true; bad(e); } }; list.push(m); });
mock.module('../../src/gfx/index.ts', () => ({ createWorld: () => new Proxy({
  prepare: async () => {}, carReady: async () => {}, rival: async () => {}, standing: 'vesper', thuds: [],
  expect: (spec: StageSpec | null, instead: boolean) => { log.push(`expect ${spec?.id ?? 'nothing'}${instead ? ' instead' : ''}`); if (instead) drawing.at(-1)?.over === false && drawing.at(-1)!.fail(new Error('Overtaken')); },
  load: (stage: StageData, _: unknown, say: Making['say']) => { log.push('draw ' + stage.spec.id); return job(drawing, stage.spec, say, undefined); },
} as any, { get: (o, k) => k in o ? o[k] : () => {} }) }));
const base = testStage(); base.notes = []; base.splits = [];
(Stages.prototype as any).generate = function (spec: StageSpec, stop: AbortSignal) {
  log.push('make ' + spec.id); const stage = { ...base, spec }, made = { stage, ground: createGround(stage), preview: makePreview(stage.road, [], stage.medals) };
  const p = job(making, spec, (d, l) => { this.pending.done = d; this.pending.label = l; this.report(d, l); }, made).then(r => { if (spec.id === 'glen-1') this.glen = r; return r; }), mine = making.at(-1)!; stop.addEventListener('abort', () => { log.push('stop ' + spec.id); mine.fail(new Error('stopped')); }); return p;
};

const [glen, , ...others] = STAGES, jarvi = others.find(s => s.place === 'jarvi')!, col = others.find(s => s.place === 'col')!, now = (l: Making[]) => l.at(-1)!;
const finish = async (l: Making[]) => { now(l).done(); await rest(); }, start = (s: StageSpec) => { page.startStage(s, { ghost: false }); return rest(); };
beforeEach(async () => { // a fresh page every time, the first stage already being made
  canvas = new EventTarget(); bar = []; toasts = []; shown = []; drawing = []; making = []; log.length = 0; said.length = 0; (await import('../../src/game/index.ts')).startGame(); for (let i = 0; i < 2000 && log.length < 2; i++) await rest(1); await rest(20); page.screenChanged('menu'); expect(log).toEqual(['expect glen-1', 'make glen-1']);
});
afterAll(() => { expect(said).toEqual([]); });

const driving = (id: string) => { expect([g.game.state.screen, g.game.state.stage?.id]).toEqual(['drive', id]); expect(toasts).toEqual([]); };
const climbs = () => { for (let i = 1; i < bar.length; i++) expect([bar[i], bar[i][0] >= bar[i - 1][0]]).toEqual([bar[i], true]); };

test('losing the picture in the club stops work on the scenery behind the map', async () => {
  page.screenChanged('privateer'); canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  await rest(20); expect(log).toEqual(['expect glen-1', 'make glen-1', 'stop glen-1']);
  expect(drawing).toHaveLength(0); expect(g.game.state.screen).toBe('privateer'); expect(toasts.at(-1)).toContain('Reload');
});

test('scenery already being drawn when the card stops is abandoned without another attempt', async () => {
  await finish(making); page.screenChanged('privateer'); canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  now(drawing).fail(new Error('Lost the picture')); await rest(20); expect(drawing).toHaveLength(1);
  expect(said).toEqual([]); expect(g.game.state.screen).toBe('privateer');
});

test('the stage that is being made anyway: the bar shows how far it is and never goes back', async () => {
  now(making).say(0.3, 'Finding a good road'); await start(glen); expect(bar.at(-1)).toEqual([0.3, 'Finding a good road']);
  now(making).say(0.5, 'Digging'); expect(bar.at(-1)).toEqual([0.5, 'Digging']); await finish(making); now(drawing).say(0.5, 'Painting the hills'); expect(bar.at(-1)).toEqual([0.74 + 0.5 * 0.21, 'Painting the hills']);
  await finish(drawing); driving('glen-1'); climbs(); expect(log).toEqual(['expect glen-1', 'make glen-1', 'draw glen-1']); // nothing twice
});

test('the same while its picture is already being made', async () => {
  await finish(making); now(drawing).say(0.5, 'Painting the hills'); await start(glen); expect(bar.at(-1)![0]).toBeCloseTo(0.845); now(drawing).say(1, 'Lighting the scene'); expect(bar.at(-1)![0]).toBeCloseTo(0.95);
  await finish(drawing); driving('glen-1'); climbs(); expect(log).toEqual(['expect glen-1', 'make glen-1', 'draw glen-1']);
});

test('another stage overtakes, on the road and in the picture', async () => {
  await start(jarvi); expect(log.slice(2)).toEqual(['stop glen-1', 'expect jarvi-1 instead', 'make jarvi-1']); now(making).say(0.2, 'Raising the hills'); expect(bar.at(-1)).toEqual([0.2, 'Raising the hills']);
  await finish(making); await start(col); expect(log.slice(5)).toEqual(['draw jarvi-1', `expect ${col.id} instead`, `make ${col.id}`]); await finish(making); await finish(drawing); driving(col.id);
});

test('a picture that fails with a stage given up earlier is begun again; one that keeps failing is not', async () => {
  const lost = () => now(drawing).fail(new Overtaken('plants/tex/leaf.webp')), pause = () => rest(130);
  await start(jarvi); await finish(making); lost(); await pause(); expect(log.filter(l => l === 'draw jarvi-1').length).toBe(2); await finish(drawing); driving('jarvi-1');
  page.quit(); await rest(); await start(col); await finish(making); for (let i = 0; i < 3; i++) { lost(); await pause(); } expect(log.filter(l => l === `draw ${col.id}`).length).toBe(3); expect(toasts.length).toBe(1); expect(g.game.state.screen).toBe('menu'); expect(said.splice(0).length).toBe(1);
});

test('there and back again', async () => {
  await start(jarvi); await start(glen); await finish(making); await finish(drawing); driving('glen-1'); expect(making.filter(m => m.over).length).toBe(making.length);
});

test('leaving while a stage is on its way: the landscape comes back, and no race starts', async () => {
  await start(jarvi); page.quit(); await rest(); for (let i = 0; i < 3; i++) { if (!now(making).over) await finish(making); if (drawing.length && !now(drawing).over) await finish(drawing); }
  expect(g.game.state.screen).toBe('menu'); expect(g.game.state.stage.id).toBe('glen-1'); expect(toasts).toEqual([]);
  await start(jarvi); await finish(making); page.quit(); await rest(); await finish(drawing); expect(g.game.state.screen).toBe('menu'); expect(g.game.state.ready).toBe(true);
});

test('leaving in the middle of a picture that has just been overtaken does not leave an empty world', async () => {
  await finish(making); await start(jarvi); page.quit(); await rest(); // the first picture was broken off, the second stage is not wanted either
  for (let i = 0; i < 4; i++) { if (!now(making).over) await finish(making); if (!now(drawing).over) await finish(drawing); } expect([g.game.state.screen, g.game.state.ready]).toEqual(['menu', true]);
});

test('after a failed mountain load, menu state is clean and choosing any other hill starts that hill', async () => {
  await finish(making); await finish(drawing);
  // Start The Nosebleed and fail while its picture is loading.
  await start(NOSE); await finish(making);
  now(drawing).fail(new Error('graphics failed')); await rest(20);
  expect(g.game.state.screen).toBe('hills');
  expect(g.game.state.phase).toBe('menu');
  expect(toasts).toEqual(['This stage could not load. Try again.']);
  expect(said.splice(0).length).toBe(1);
  // Choosing Mount Sandwich starts Mount Sandwich cleanly, not The Nosebleed.
  await start(HILLS[0]!); await finish(making); await finish(drawing);
  expect([g.game.state.screen, g.game.state.stage?.id]).toEqual(['drive', HILLS[0]!.id]);
});

test('a failed load after a finished run still returns cleanly to menu phase and restores the landscape', async () => {
  await finish(making); await finish(drawing);
  await start(glen);
  g.game.skipCountdown(); g.game.skipCountdown(); g.game.finish();
  expect(g.game.state.phase).toBe('finished');
  await start(jarvi); await finish(making);
  now(drawing).fail(new Error('missing file')); await rest(20);
  expect(g.game.state.screen).toBe('menu');
  expect(g.game.state.phase).toBe('menu');
  expect(toasts.at(-1)).toBe('This stage could not load. Try again.');
  expect(said.splice(0).length).toBe(1);
  // The background landscape comes back automatically when the previous world was lost.
  for (let i = 0; i < 4; i++) { if (!now(making).over) await finish(making); if (!now(drawing).over) await finish(drawing); }
  expect([g.game.state.screen, g.game.state.ready, g.game.state.stage?.id]).toEqual(['menu', true, 'glen-1']);
});

test('when the page has been updated behind the game it says so, and the button asks the page around it for the new version', async () => {
  await finish(making); await finish(drawing);
  const line = { textContent: '' }, button: any = { focus() {} }, panel = { hidden: true, querySelector: (q: string) => q === 'p' ? line : button }, how: unknown[] = [];
  const { fetch } = g, { querySelector } = g.document; let status = 200;
  Object.assign(g, { __PRINTS__: {}, claude: { hot: { restart: (o: unknown) => how.push(o) } }, fetch: async () => new Response('', { status }) });
  g.document.querySelector = (q: string) => q === '#graphics-error' ? panel : querySelector(q);
  const tryNose = async () => { await start(NOSE); await finish(making); now(drawing).fail(new Error('ground/ice.book.webp: 403')); await rest(20); };
  try {
    await tryNose(); expect([g.game.state.screen, toasts.length, panel.hidden]).toEqual(['hills', 1, true]); // the page is still there: only this road would not come
    status = 403; await tryNose(); expect([g.game.state.screen, toasts.length, panel.hidden]).toEqual(['hills', 2, false]);
    expect(line.textContent).toBe('There is a newer version of the game. Reload to get it. Everything you have won is kept.');
    button.onclick(); expect(how).toEqual([{ required: 'hard-reload' }]);
    expect(said.splice(0).length).toBe(2);
  } finally { delete g.__PRINTS__; delete g.claude; g.fetch = fetch; g.document.querySelector = querySelector; }
});
