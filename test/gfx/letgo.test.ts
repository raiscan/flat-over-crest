import { afterAll, beforeAll, expect, test } from 'bun:test';
import { Glob } from 'bun';
import type { SceneFrame, StageData } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { testStage } from '../../src/game/teststage.ts';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { World } from '../../src/gfx/world.ts';
import { Overtaken } from '../../src/shared/files.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { card, line, pictures, plugIn, rest, unplug } from './fakecard.ts';

// What is given up half-way or does not come over the line must not stay on the graphics card. One world for all tests: some shaders are shared by the whole page.
const g = globalThis as any; let world: World, glen: StageData, jarvi: StageData;
const load = (s: StageData) => world.load(s, createGround(s), () => {}), quiet = async () => { for (let n = -1; n !== line.asked.length;) { n = line.asked.length; await rest(12); } };
/** what `now` has more (+) and less (-) than `before` */
const change = (before: string[], now: string[]) => { const left = [...before], more: string[] = []; for (const t of now) { const i = left.indexOf(t); if (i < 0) more.push('+ ' + t); else left.splice(i, 1); } return [...more, ...left.map(t => '- ' + t)]; };
const broken = (what: RegExp) => { line.before = p => { if (what.test(p)) throw new Error('the line broke'); }; }, mended = () => { line.before = null; };
const held = (what: RegExp) => { let go!: () => void; const gate = new Promise<void>(r => { go = r; }); line.before = p => what.test(p) ? gate : undefined; return () => { mended(); go(); }; };
const warn = console.warn; let said: string[] = [];

beforeAll(async () => {
  console.warn = (...a: unknown[]) => { said.push(a.map(String).join(' ')); };
  g.__PRINTS__ = Object.fromEntries([...new Glob('**/*.{webp,jpg,png,json}').scanSync(`${import.meta.dir}/../../assets`)].map(f => [f.replaceAll('\\', '/'), 'x']));
  glen = testStage(); jarvi = await generateStage({ id: 'other', name: 'Other', place: 'jarvi', look: 'jarvi_day', seed: 77, length: 1500, difficulty: 0.4 }); // small, but with people, swans and moose
  world = new World(plugIn());
}, 60000);
afterAll(() => { console.warn = warn; delete g.__PRINTS__; unplug(); });

test('a car chosen before the first one has come is the one that stands there', async () => {
  world.apply({ ...DEFAULTS, car: 'vesper' }); const go = held(/^car\/vesper/), ready = world.prepare(() => {}); await rest(20);
  world.apply({ ...DEFAULTS, car: 'dorata' }); go(); await ready; expect(world.standing).toBe('dorata');
  await world.carReady(true); await quiet(); expect(card.alive('Texture').filter(t => t === 'Texture 4096x4096 SRGB8_ALPHA8').length).toBe(1); // one car, one coat of paint
});

test('turning past a row of cars while the first is on its way brings only the last', async () => {
  const go = held(/^car\/tarn\//);
  line.asked = [];
  world.apply({ ...DEFAULTS, car: 'tarn' });
  const arrived = world.carReady();
  try {
    await rest(20);
    for (let i = 0; i < 12; i++) world.apply({ ...DEFAULTS, car: i % 2 ? 'blur' : 'cabbage' });
    world.apply({ ...DEFAULTS, car: 'pip' });
    expect(world.standing).toBe('dorata');
  } finally { go(); }
  await arrived;
  expect(world.standing).toBe('pip');
  await world.carReady(true);
  expect(line.asked.filter(f => /^car\/(blur|cabbage)\//.test(f))).toEqual([]);
  expect(pictures.size).toBe(0);
  world.apply({ ...DEFAULTS, car: 'dorata' }); await world.carReady(true);
}, 20000);

test('one colour, trim and lettering can follow one another on the same car', async () => {
  const before = card.alive(), look = { primary: '#2f5d8c', secondary: '#2f5d8c', accent: '#2f5d8c', plain: true, number: 19, wrap: 'none' as const };
  const m = await CarModel.load(world.r.g, 'tarn', false, { look, current: () => true });
  await m.firstCoat(look, 0); await m.whole;
  const blue = card.alive();
  m.paint({ ...look, secondary: '#ffffff' }, 0); await m.painted();
  const trim = card.alive();
  expect(trim.length).toBeGreaterThan(blue.length);
  m.paint({ ...look, plain: false }, 0); await m.painted();
  expect(card.alive().length).toBeGreaterThan(trim.length);
  await m.dry(); expect(change(blue, card.alive())).toEqual([]);
  m.dispose(); expect(change(before, card.alive())).toEqual([]); expect(pictures.size).toBe(0);
}, 20000);

test('a car that does not come leaves nothing behind', async () => {
  const before = card.alive(); broken(/tarn\/car_lod1/);
  expect(await CarModel.load(world.r.g, 'tarn').then(() => 'came', e => (e as Error).message)).toBe('the line broke'); await quiet(); mended();
  expect(change(before, card.alive())).toEqual([]);
  const m = await CarModel.load(world.r.g, 'tarn'); await m.whole; expect(m.fine).toBe(true); m.dispose(); expect(change(before, card.alive())).toEqual([]); expect(pictures.size).toBe(0);
}, 20000);

test('the shapes of a car do not wait for its table of materials', async () => {
  const before = card.alive(), go = held(/tarn\/tex\/materials\.json/); line.asked = []; const coming = CarModel.load(world.r.g, 'tarn'); await rest(20);
  try { expect(line.asked.filter(f => /^car\/tarn\/.*\.glb$/.test(f)).length).toBe(3); } finally { go(); }
  const m = await coming; await m.whole; expect(m.fine).toBe(true); m.dispose(); await quiet(); expect(change(before, card.alive())).toEqual([]); expect(pictures.size).toBe(0);
}, 20000);

test('what stickers are printed with goes as soon as they are on, on our own car and on the other one', async () => {
  const before = card.alive(), m = await CarModel.load(world.r.g, 'tarn'), look = { ...DEFAULTS.cars.tarn.paint, number: 7 }; m.paint({ ...look, wrap: 'none' }, 0); await m.whole; await m.dry(); const bare = card.alive();
  m.paint({ ...look, wrap: 'zebra' }, 0); await rest(20); expect(card.alive().length).toBeGreaterThan(bare.length); await m.dry(); expect(change(bare, card.alive())).toEqual([]);
  const other = m.twin(), two = card.alive(); other.paint({ ...look, wrap: 'tartan' }, 0); await other.dry(); expect(change(two, card.alive())).toEqual([]); other.dispose(); m.dispose(); expect(change(before, card.alive())).toEqual([]);
}, 20000);

test('the full shape of a car gets a second try, and so do its bumps', async () => {
  const before = card.alive(), good = await CarModel.load(world.r.g, 'tarn'); await good.whole; const all = change(before, card.alive()); good.dispose();
  for (const what of [/tarn\/car\.glb/, /tarn\/tex\/\w+_nrm/]) {
    broken(what); const m = await CarModel.load(world.r.g, 'tarn'); await m.whole; mended(); line.asked = []; await rest(6000); await quiet();
    expect(m.fine).toBe(true); expect(line.asked.some(f => what.test(f))).toBe(true); expect(change(before, card.alive())).toEqual(all); m.dispose(); expect(change(before, card.alive())).toEqual([]);
  }
}, 40000);

test('a ghost whose car does not come: no storm of requests, and it comes later', async () => {
  const wheels = Array.from({ length: 4 }, () => ({ steer: 0, spin: 0, travel: 0 })), frame = { dt: 0.016, camera: { pos: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 1, near: 0.1, mode: 'chase', cut: false }, car: null, ghost: { car: 'trophee', pos: [0, 0, 0], quat: [0, 0, 0, 1], wheels }, lights: { head: false, brake: false, reverse: false }, horn: false, events: [], doors: false, tyres: 'gravel' } as unknown as SceneFrame;
  const before = card.alive(), tries = () => line.asked.filter(f => /trophee\/car_lod1/.test(f)).length; line.asked = []; broken(/trophee\/car_lod1/);
  for (let i = 0; i < 150; i++) { world.car.update(frame); await rest(16); } expect(tries()).toBe(3); expect(change(before, card.alive())).toEqual([]); mended(); // three tries are one request of files.ts
  for (let i = 0; i < 300; i++) { world.car.update(frame); await rest(16); } expect(tries()).toBe(4); expect(change(before, card.alive()).length).toBeGreaterThan(5);
}, 40000);

test('a change of mind while a stage loads gives everything back', async () => {
  for (const m of [world.car.model, (world.car as any).ghostModel as CarModel | null]) await m?.dry(); // what they were painted with would go by itself in the middle of this
  for (const s of [glen, jarvi]) { world.expect(s.spec, false); await quiet(); await load(s); } // the plants of both places are here now; they stay for the next visit
  await load(glen); await quiet(); const clean = card.alive();
  await load(jarvi); await load(glen); await quiet(); expect(change(clean, card.alive())).toEqual([]); // loading again and again does not add up
  const mind = () => world.expect(glen.spec, true), stopped = (p: Promise<void>) => p.then(() => 'loaded', e => e instanceof Overtaken ? 'Overtaken' : String(e));
  line.asked = []; await load(jarvi); await quiet(); const files = line.asked.filter((f, i) => !f.startsWith('ground/') || i % 8 === 0); /* the soil is the same three pictures over and over */ await load(glen); await quiet(); for (const kind of ['ground/', 'sky/', 'props/crowd', 'animals/moose', 'animals/swan']) expect(files.some(f => f.startsWith(kind))).toBe(true);
  for (const late of files) { // everything else is there, this one is still on its way
    const go = held(new RegExp(`^${late.replaceAll('.', '\\.')}$`)), first = stopped(load(jarvi)); await quiet(); mind(); expect([late, await first]).toEqual([late, 'Overtaken']); go(); await load(glen); await quiet();
    expect([late, ...change(clean, card.alive())]).toEqual([late]); expect([late, pictures.size]).toEqual([late, 0]);
  }
  for (let k = 1; k <= files.length; k++) { // the moment the k-th file is asked for
    let n = 0; line.before = () => { if (++n === k) mind(); }; const how = await stopped(load(jarvi)); mended(); await load(glen); await quiet();
    expect([k, how, ...change(clean, card.alive())]).toEqual([k, 'Overtaken']);
  }
  expect(pictures.size).toBe(0); expect(card.wrong).toEqual([]);
}, 60000);

test('a stage whose files do not come gives everything back', async () => {
  await load(glen); await quiet(); const clean = card.alive(); line.asked = []; await load(jarvi); await quiet(); const files = [...line.asked]; await load(glen);
  for (const kind of ['ground/', 'sky/', 'props/', 'animals/']) {
    const file = files.findLast(f => f.startsWith(kind) && !f.endsWith('.json'))!; broken(new RegExp(file.replaceAll('.', '\\.')));
    const how = await load(jarvi).then(() => 'loaded', () => 'failed'); expect([kind, how]).toEqual([kind, kind === 'animals/' ? 'loaded' : 'failed']); mended(); await load(glen); await quiet(); expect([kind, ...change(clean, card.alive())]).toEqual([kind]);
  }
  expect(pictures.size).toBe(0); expect(card.wrong).toEqual([]);
}, 60000);
