/**
 * What the menus would read out and nobody has recorded: presses its way through every page as a new player and as one who owns everything.
 *   bun tools/unsaid.ts [--steps 5000] [--json out.json]
 * At the end stands what has to be recorded so that all of it can be said, ready for art/audio/codriver/menu.json. The career for grown-ups is never read out.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { open, put, El } from '../test/ui/page.ts';
import { ALL_CARS, BIKES, CARS, CAR_SPEC, CO_DRIVERS, SHED, TRUCKS, type Settings } from '../src/contracts.ts';
import { spoken, partsOf, wordId } from '../src/shared/words.ts';
import { POINTS, SURVIVE } from '../src/shared/arena-set.ts';
import { BULLRING } from '../src/shared/bullring.ts';

const args = process.argv.slice(2), opt = (n: string, or = '') => { const i = args.indexOf('--' + n); return i < 0 ? or : args[i + 1]!; };
const steps = Number(opt('steps', '5000')), json = opt('json');

// time stands still unless we say so: every timer runs when it is its turn, and nobody waits
let now = 0, next = 1; const timers = new Map<number, { at: number; f: () => void }>();
const wait = (ms: number) => { const end = now + ms; for (;;) { let id = 0, at = end; for (const [k, t] of timers) if (t.at <= at && (t.at < at || !id)) { id = k; at = t.at; } if (!id) break; const { f } = timers.get(id)!; timers.delete(id); now = at; f(); } now = end; };
open();
put({ requestAnimationFrame: () => 1, cancelAnimationFrame() {}, setInterval: () => 0, clearInterval() {}, setTimeout: (f: () => void, ms = 0) => { timers.set(next, { at: now + ms, f }); return next++; }, clearTimeout: (id: number) => { timers.delete(id); }, performance: { now: () => now } });

const { createUI } = await import('../src/ui/index.ts'), { STAGES, TRACKS, EVERY, otherWay, randomStage } = await import('../src/stage/index.ts');
const { Purse } = await import('../src/game/purse.ts'), { Shed } = await import('../src/game/shed.ts'), { Career } = await import('../src/game/career.ts'), { Season } = await import('../src/game/rwc.ts'), { DustRun } = await import('../src/game/dust.ts'), { DragBook, FuelBook } = await import('../src/game/drag.ts'), { HillBook } = await import('../src/game/climb.ts'), { DEFAULTS } = await import('../src/game/records.ts');
const { RXWC } = await import('../src/shared/rwc.ts'), { NOSE } = await import('../src/shared/nose.ts'), { HILLS } = await import('../src/shared/climb.ts'), { FOES } = await import('../src/shared/foes.ts'), { LEVELS } = await import('../src/shared/career.ts'), { Rng } = await import('../src/shared/rng.ts');

const { machineWord } = await import('../src/ui/format.ts'), { monster } = await import('../src/shared/monsters.ts'), { rack } = await import('../src/gfx/monsters/rack.ts'), { TRICK, inShed } = await import('../src/shared/shed.ts'), { CO_DRIVER } = await import('../src/shared/codrivers.ts'), { ONESIE } = await import('../src/shared/onesies.ts');

const said = new Map<string, string>();
function walk(rich: boolean, seed: number, device: 'keyboard' | 'gamepad' | 'touch') {
  const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } } as unknown as Storage, at = () => store;
  const shed = new Shed(at), medal = () => (rich ? 'gold' as const : null); if (rich) for (const id of SHED) shed.open(id);
  const purse = new Purse(STAGES, medal, at, () => rich, () => [], shed, () => rich);
  if (rich) { purse.coins = 9999; purse.has = () => true; }
  const career = new Career(purse, at), season = new Season(STAGES, purse, at), cross = new Season(TRACKS, purse, at, RXWC), dust = new DustRun(EVERY, purse, at), hillBook = new HillBook(at), drags = new DragBook(at), fuel = new FuelBook(at);
  let settings: Settings = structuredClone(DEFAULTS); const rng = new Rng(seed, 3);
  const live = (o: object, more: object) => new Proxy(o, { get: (t: any, k) => { if (k in more) return (more as any)[k]; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
  const side = (name: string, me: boolean) => ({ name, me, host: me, car: 'vesper', here: true, ready: false, time: null, out: false, wins: 0 });
  const party = { view: () => ({ line: 'on', hosting: true, me: side('Muddy Badger', true), others: [side('Brave Kettle', false)], seats: 2, road: STAGES[0], real: false, phase: 'lobby', won: null, name: 'Muddy Badger', build: 'x', theirBuild: 'x', games: [] }), look() {}, newName() {}, host() {}, join() {}, leave() {}, ready() {}, pick() {}, rest() {} };
  const host = new Proxy({
    stages: STAGES, tracks: TRACKS, purse, shed, hillBook, drags, fuel, party, career: live(career, { enter() {}, leave() {}, start() {} }), rwc: live(season, { enter() {} }), rxwc: live(cross, { enter() {} }), dust: live(dust, { enter() {} }),
    privateer: { on: false, driving: false, inside: false, book: { village: 1 }, enter() {}, leave() {}, turn() {} }, medals: { count: () => rich ? [3, 2, 1] : [0, 0, 0], golden: () => rich }, record: () => rich ? { best: 200, medal: 'gold', splits: [] } : null,
    otherWay: (s: any) => s.back ? EVERY.find(q => q.id === s.id.replace(/-back$/, ''))! : rich ? otherWay(s) : null, randomStage, getSettings: () => settings, setSettings: (s: Settings) => { settings = { ...s, aloud: true }; }, preview: () => new Promise(() => {}),
    pad: null, read: (texts: string[]) => { for (const t of texts) if (!said.has(t)) said.set(t, `${rich ? 'rich' : 'new'} ${ui?.screen}`); },
  } as any, { get: (t, k) => k in t ? t[k] : () => undefined });
  const ui = createUI(new El('div') as unknown as HTMLElement, host); ui.scenery(null); ui.setDevice(device);
  const KEYS = ['down', 'down', 'up', 'right', 'right', 'left', 'ok', 'ok', 'back', 'tabL', 'tabR', 'way'] as const;
  const PAGES = ['title', 'who', 'menu', 'race', 'hills', 'tracks', 'stages', 'random', 'ready', 'garage', 'shed', 'setup', 'stickers', 'shop', 'cups', 'options', 'howto', 'help', 'career', 'rwc', 'rxwc', 'dust', 'together', 'lobby', 'present'] as const;
  const cars = [...CARS, ...BIKES, ...SHED], odd = new Map<string, number>();
  for (let i = 0; i < steps; i++) {
    if (i % 60 === 0) { const page = PAGES[(i / 60) % PAGES.length]!; if (rich) settings = { ...settings, car: cars[Math.floor(rng.range(0, cars.length))]! }; try { ui.go(page as 'menu'); wait(1500); } catch (e) { odd.set(`${page}: ${(e as Error).message}`, 1); } continue; }
    const key = KEYS[Math.floor(rng.range(0, KEYS.length))]!;
    try { ui.nav(key as 'ok'); wait(ui.screen === 'results' ? 1500 : 500); } catch (e) { const what = `${ui.screen} ${key}: ${(e as Error).message}`; odd.set(what, (odd.get(what) ?? 0) + 1); try { ui.go('menu'); } catch { /* the next page, then */ } }
  }
  // the pages that only a drive leads to
  const say = (what: string, f: () => void, keys = 6) => { try { f(); wait(1500); for (let i = 0; i < keys; i++) { ui.nav('right'); wait(500); } } catch (e) { odd.set(`${what}: ${(e as Error).message}`, 1); } };
  const info = (spec: any) => ({ spec, preview: { length: spec.length, xz: [], y: [], surfaces: [], medals: { gold: 1, silver: 2, bronze: 3 }, splits: [] }, notes: [], record: null, ghost: false });
  say('the Bullring', () => { ui.go('shed'); ui.nav('tabL'); wait(500); ui.nav('down'); wait(500); ui.nav('down'); }, 0);
  for (const spec of [...STAGES, ...TRACKS, ...EVERY, NOSE, ...HILLS, POINTS, BULLRING, SURVIVE]) for (const heat of [true, false]) say('loading ' + spec.id, () => ui.go('loading', { spec, heat }), 0);
  for (let i = 0; i < 12; i++) say('loading', () => ui.go('loading', { spec: STAGES[0]! }), 0); // every tip once
  for (const spec of [STAGES[0]!, HILLS[0]!, POINTS]) say('pause', () => { ui.stageReady(info(spec) as never); ui.go('pause'); for (let i = 0; i < 8; i++) { ui.nav('down'); wait(500); } }, 0);
  const run = { spec: STAGES[0]!, time: 200, penalty: 0, medals: { gold: 150, silver: 170, bronze: 210 }, splits: [{ time: 200, delta: NaN }], against: 'none', previousBest: null, record: true, topSpeed: 30, longestJump: 0, next: STAGES[1]!, reward: null }, table = ['You', 'Mudwina'].map((name, i) => ({ name, time: 60 + i, you: !i }));
  const ends: [string, object][] = [...(['gold', 'silver', 'bronze', null] as const).map((medal): [string, object] => ['road', { medal }]), ['platinum', { medal: 'gold', platinum: { time: 300, first: true } }], ['other way', { medal: 'bronze', opened: otherWay(STAGES[0]!) }], ['prize', { medal: 'gold', reward: { run: 2, best: 1, cups: [{ id: 'forest', grade: 1, car: 'bock', coins: 5 }] } }],
    ...FOES.flatMap(f => [true, false].map((won): [string, object] => ['rival', { medal: null, rival: { name: f.name, won, by: 1 } }])), ...[true, false].map((heat): [string, object] => ['circuit', { spec: TRACKS[0]!, next: null, medal: heat ? null : 'gold', standing: { heat, place: 1, table } }]),
    ['mountain', { spec: NOSE, medal: 'gold', next: null, ascent: { car: 'conker', board: [{ who: -1, name: 'You', time: 200 }] } }], ['shed', { medal: null, shed: { car: 'runnerbean', before: null, counts: {} } }],
    ...[true, false].map((gold): [string, object] => ['rwc', { medal: 'gold', rwc: { road: 1, of: 23, gold, short: 2, next: gold ? STAGES[1]! : null } }]), ...[null, 1].map((over): [string, object] => ['dust', { medal: 'gold', dust: { stage: 1, place: 1, over, next: over ? null : STAGES[1]!, rows: [{ who: -1, name: 'You', time: 200, at: 1 }], class: 'car', best: 1, medals: run.medals, better: true, mishap: null, sticker: false, trucks: false, roads: false } }])];
  ends.push(['the Bullring', { spec: POINTS, ring: { roses: 3, score: 9000, best: 9000, highest: 2, cups: 1 } }]);
  for (const count of [0, 1, 2, 3, 4]) ends.push(['Dodge', { spec: SURVIVE, dodge: { won: count > 0, count: count || 1, roses: 1, best: count, flowers: 1 } }]);
  for (const [what, more] of ends) say('results of ' + what, () => ui.go('results', { ...run, ...more } as never));
  for (const level of LEVELS) for (const grade of [0, 1, 3] as const) say('a test', () => ui.go('results', { ...run, medal: null, career: { id: level.tests[0]!.id, level, test: { word: level.tests[0]!.word, goal: level.tests[0]!.goal, value: 1, grade, better: true, silver: 1, gold: 1 }, rally: null, reward: { run: 0, best: 0, cups: [] }, licence: grade === 3, opened: null, next: level.tests[1]!.id } } as never));
  for (let place = 1; place < 9; place++) say('a rally', () => ui.go('results', { ...run, medal: null, career: { id: LEVELS[0]!.rally.id, level: LEVELS[0]!, test: null, rally: { road: 2, rows: [{ who: -1, name: 'You', time: 200, total: 200, times: [200] }], place, over: true }, reward: { run: 0, best: 0, cups: [] }, licence: false, opened: null, next: LEVELS[0]!.rally.id } } as never));
  for (const hill of HILLS) for (const end of ['top', 'stuck'] as const) say('hill score', () => { const ride = { bike: 'conker', height: end === 'top' ? hill.rise : 1, x: 0, s: 1, time: end === 'top' ? 20 : null, end }; ui.go('hillScore', { hill, ride, round: { tries: [ride, ride, ride], best: ride }, record: false } as never); }, 4);
  for (let place = 1; place < 9; place++) say('down the hill', () => ui.go('hillScore', { down: true, time: 20, place, bike: 'conker', record: false, fallen: false } as never), 4);
  for (const car of [...CARS, ...TRUCKS, ...BIKES]) say('prize ' + car, () => { const fresh = [car]; Object.defineProperty(purse, 'fresh', { value: fresh, configurable: true, writable: true }); ui.go('prize'); wait(6000); }, 3);
  return odd;
}
const odd = new Map<string, number>();
for (const rich of [false, true]) for (const [i, device] of (['keyboard', 'gamepad', 'touch'] as const).entries()) for (const [k, n] of walk(rich, 11 + i, device)) odd.set(k, (odd.get(k) ?? 0) + n);

// and what is only said of one machine or one person: chance need not have come across it
const note = (...texts: string[]) => { for (const t of texts) if (!said.has(t)) said.set(t, 'by name'); };
for (const id of ALL_CARS) if (!CAR_SPEC[id].soon) { const word = machineWord(id); note(CAR_SPEC[id].name, word, `Set up the ${word.toLowerCase()}`, `Choose your ${word.toLowerCase()}, its paint and its ${inShed(id) ? 'number' : 'tyres'}.`); if (monster(id)) note(...rack(id).map(b => b.name)); if (inShed(id) && TRICK[id]) note(`Try the horn.  ·  ${TRICK[id].word}`); }
for (const who of CO_DRIVERS) note(CO_DRIVER[who].name, CO_DRIVER[who].line, `${CO_DRIVER[who].name}, ${ONESIE[who].animal}`);

const book = (JSON.parse(readFileSync('assets/audio/voices/rory/codriver.json', 'utf8')) as Record<string, Record<string, [number, number]>>)['voice-words']!, has = (id: string) => !!book[id];
// every time another one: numbers, and the names that players roll for each other
const list = [...said].filter(([text]) => wordId(text)).map(([text, where]) => ({ text, where })), missing = list.filter(q => !spoken(q.text, has).length), loose = (t: string) => /\d/.test(t) || t.startsWith('You are ');
const live = missing.filter(q => loose(q.text)), lines = missing.filter(q => !loose(q.text));
// the fewest recordings: a text is taken apart where somebody else needs the same part, or has it already. Otherwise it is said in one go, which sounds better
const uses = new Map<string, Set<string>>(), whole = new Set(lines.map(q => wordId(q.text)));
const take = (text: string, by: string): void => { for (const part of partsOf(text)) { const id = wordId(part); uses.set(id, (uses.get(id) ?? new Set()).add(by)); if (part !== text) take(part, by); } };
for (const { text } of lines) take(text, wordId(text));
// a longer sentence with a comma in it is one sentence
const sentence = (t: string) => !/ · |[.!?…] /.test(t) && (partsOf(t).length > 2 || t.split(' ').length > 9 || t.startsWith('Pedal'));
const wanted = new Map<string, string>(), want = (text: string): void => {
  const id = wordId(text); if (has(id) || wanted.has(id)) return;
  const parts = partsOf(text); if (parts.length > 1 && !sentence(text) && parts.some(p => { const q = wordId(p); return has(q) || whole.has(q) || uses.get(q)!.size > 1; })) parts.forEach(want); else wanted.set(id, text.trim());
};
for (const { text } of lines) want(text);
for (const q of lines) console.log(`${q.where.padEnd(16)} ${q.text}`);
console.log('\nevery time another one:'); for (const q of live) console.log(`${q.where.padEnd(16)} ${q.text}`);
console.log('\nto be recorded:'); for (const [id, text] of wanted) console.log(`${id} | ${text}`);
console.log(`\n${list.length} texts, ${list.length - missing.length} can be said, ${lines.length} not: ${wanted.size} recordings would do. ${live.length} more are never the same twice`);
if (odd.size) console.log('\nwent wrong:\n' + [...odd].map(([k, n]) => `${n} x ${k}`).join('\n'));
if (json) writeFileSync(json, JSON.stringify(Object.fromEntries(wanted), null, 1));
process.exit(0);
