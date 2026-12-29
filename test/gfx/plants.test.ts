import { afterAll, beforeAll, expect, test } from 'bun:test';
import { Glob } from 'bun';
import type { PlaceId, SceneFrame, StageData } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { testStage } from '../../src/game/teststage.ts';
import { World } from '../../src/gfx/world.ts';
import { Overtaken, room } from '../../src/shared/files.ts';
import { createGround, STAGES } from '../../src/stage/index.ts';
import { kindsOf } from '../../src/stage/species.ts';
import { makeTrack } from '../../src/stage/practice.ts';
import { card, line, pictures, plugIn, rest, unplug } from './fakecard.ts';

// The plants of a place weigh hundreds of megabytes: those of two places may lie on the graphics card, on a small one those of one place.
const g = globalThis as any, PLACES: PlaceId[] = ['glen', 'jarvi', 'fjell', 'col', 'terra'], flat = testStage(), ground = createGround(flat);
/** the hand-made stage with everything that can grow in a place */
const stage = (place: PlaceId, id: string = place): StageData => ({ ...flat, spec: { ...flat.spec, id, place, look: STAGES.find(s => s.place === place)!.look }, scatter: kindsOf(place).map((kind, i) => ({ kind, count: 2, data: new Float32Array([i * 9, 0, 20, 0, 1, 0, 0, 0.5, i * 9, 0, 300, 1, 1, 0, 0, 0.2]) })) });
const scene = { dt: 0.016, camera: { pos: [100, 2, 0], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, -1], fov: 1, near: 0.1, mode: 'chase', cut: false }, car: null, ghost: null, rival: null, lights: { head: false, brake: false, reverse: false }, horn: false, events: [], doors: false, tyres: 'gravel' } as unknown as SceneFrame;
const quiet = async () => { for (let n = -1; n !== line.asked.length;) { n = line.asked.length; await rest(12); } };
const files = {} as Record<PlaceId, Set<string>>; let world: World, tex: { name: string; handle: { gone: boolean } }[] = [], most = 0;
/** the plant pictures on the card, and the smallest number of places they can belong to */
const here = () => (tex = tex.filter(t => !t.handle.gone)).map(t => t.name).sort();
const count = (names = here()) => !names.length ? 0 : PLACES.some(p => names.every(n => files[p].has(n))) ? 1 : PLACES.some(p => PLACES.some(q => names.every(n => files[p].has(n) || files[q].has(n)))) ? 2 : 3;

/** what the game does: say what is coming, make the road, load it; `draw`: the stage before is still on the screen */
async function go(s: StageData, instead = false, draw = false) {
  line.before = draw ? () => { world.frame(scene); } : null; world.expect(s.spec, instead); await quiet(); if (draw) world.frame(scene); line.before = null;
  await world.load(s, ground, () => {}); world.frame(scene); await quiet();
}
async function open(car = true) {
  world = new World(plugIn()); world.apply(DEFAULTS); world.resize(640, 360); if (car) await world.prepare(() => {}); tex = []; most = 0; for (const p of PLACES) files[p] = new Set(await world.r.library.files(kindsOf(p)));
  const make = world.r.g.texture.bind(world.r.g); world.r.g.texture = o => { const t = make(o); if (/^(plants|rocks)\//.test(o.name ?? '')) { tex.push(t as any); most = Math.max(most, count()); } return t; };
}
beforeAll(async () => { g.__PRINTS__ = Object.fromEntries([...new Glob('**/*.{webp,jpg,png,json}').scanSync(`${import.meta.dir}/../../assets`)].map(f => [f.replaceAll('\\', '/'), 'x'])); await open(); });
afterAll(() => { room.small = false; delete g.__PRINTS__; unplug(); });
const all = (...p: PlaceId[]) => [...new Set(p.flatMap(q => [...files[q]]))].sort();

test('the plants of the first stage are fetched at once, but wait with unpacking until the car can be seen', async () => {
  const till = async (ok: () => boolean) => { for (const end = Date.now() + 10000; !ok() && Date.now() < end;) await rest(10); }, isPicture = (f: string) => /^(plants|rocks)\/.*\.(webp|jpg)$/.test(f), asked = () => line.asked.filter(isPicture).sort(), have = (p: PlaceId) => till(() => here().length >= files[p].size);
  try {
    await open(false); line.asked = []; world.expect(stage('glen').spec, false); const glen = all('glen').filter(isPicture); await till(() => asked().length >= glen.length); await quiet();
    expect(asked()).toEqual(glen); expect(here()).toEqual([]); expect(pictures.size).toBe(0);
    await world.prepare(() => {}); await have('glen'); expect(here()).toEqual(all('glen')); expect(asked()).toEqual(glen); // …and none is asked for twice
    // somebody chooses another stage before the car is there: only the plants of that one come
    await open(false); world.expect(stage('glen').spec, false); await rest(5); world.expect(stage('terra').spec, true); await quiet(); expect(here()).toEqual([]); await world.prepare(() => {}); await have('terra'); await quiet(); expect(here()).toEqual(all('terra'));
  } finally { await open(); }
}, 60000);

test('all five places and back again: never the plants of more than two', async () => {
  const looks: Record<string, string> = {}; let before: PlaceId | null = null;
  for (const p of [...PLACES, ...PLACES.toReversed().slice(1)]) {
    await go(stage(p), false, !!before); expect([p, count()]).toEqual([p, before ? 2 : 1]); expect(here()).toEqual(all(p, ...(before ? [before] : [])));
    const drawn = world.r.flora!.kinds.map(k => [k.name, k.lods.length, ...Object.values(k.tex).flatMap(t => [t.col, t.nrm, t.mat].map(x => `${x.name} ${(x.handle as any).size} ${(x.handle as any).gone}`))].join()).join('\n');
    expect([p, drawn]).toEqual([p, looks[p] ??= drawn]); expect(drawn).not.toContain('true'); before = p;
  }
  expect(most).toBe(2); expect(card.wrong).toEqual([]);
}, 60000);

test('to and fro between two places brings nothing again, and another stage of the same place throws nothing out', async () => {
  await go(stage('glen')); await go(stage('jarvi')); await go(stage('jarvi', 'second')); line.asked = []; const had = card.alive('Buffer').length;
  await go(stage('glen')); await go(stage('jarvi')); expect(line.asked.filter(f => /^(plants|rocks)\/.*\.(webp|jpg|png|glb)$/.test(f))).toEqual([]); expect(card.alive('Buffer').length).toBe(had); expect(here()).toEqual(all('glen', 'jarvi'));
}, 20000);

test('a change of mind: the stage on the screen keeps its plants, the one dropped does not', async () => {
  await go(stage('glen')); await go(stage('jarvi')); most = 0;
  for (const wait of [0, 1, 30]) { // dropped before, while and after its plants come
    world.expect(stage('col').spec, false); await rest(wait); world.frame(scene); world.expect(stage('terra').spec, true); await quiet(); world.frame(scene); expect(here()).toEqual(all('jarvi', 'terra'));
    world.expect(null, true); await quiet(); world.frame(scene); // back to the one on the screen
  }
  for (const k of [1, 20, 60, 100]) { // …and in the middle of loading it
    let n = 0; line.before = () => { if (++n === k) world.expect(stage('fjell').spec, true); }; world.expect(stage('col').spec, false); await rest(k === 1 ? 0 : 3); const how = await world.load(stage('col'), ground, () => {}).then(() => 'loaded', e => e instanceof Overtaken ? 'dropped' : String(e)); line.before = null;
    expect(['loaded', 'dropped']).toContain(how); await go(stage('fjell')); expect(count()).toBe(2); for (const f of files.fjell) expect(here()).toContain(f); await go(stage('jarvi'));
  }
  for (const small of [false, true]) { // …and when all its files have come, but its pictures are still being unpacked
    room.small = small; const unpack = g.createImageBitmap; let open!: () => void; const gate = new Promise<void>(r => { open = r; }); g.createImageBitmap = async (...a: unknown[]) => { await gate; return unpack(...a); };
    world.expect(stage('glen').spec, false); const dropped = world.load(stage('glen'), ground, () => {}).then(() => 'loaded', e => e instanceof Overtaken ? 'dropped' : String(e)); await quiet();
    world.expect(stage('terra').spec, true); world.expect(stage('col').spec, true); await rest(20); open(); g.createImageBitmap = unpack; expect(await dropped).toBe('dropped'); await go(stage('col')); for (const f of files.col) expect(here()).toContain(f); await go(stage('jarvi'));
  }
  room.small = false; expect(most).toBe(2); expect(card.wrong).toEqual([]); expect(pictures.size).toBe(0);
}, 60000);

test('what both places have comes for the second, even if the first gives it up only a while later', async () => {
  const had = g.Image; g.Image = class { src = ''; async decode() { await rest(40); throw new Error('no such file'); } }; // the other way to a picture takes its time to fail
  try {
    for (const [first, second] of [['glen', 'jarvi'], ['jarvi', 'glen'], ['col', 'glen']] as const) for (const wait of [2, 40]) {
      await open(); line.before = p => /^(plants|rocks)\//.test(p) ? rest(15) : undefined; world.expect(stage(first).spec, false); await rest(wait);
      world.expect(stage(second).spec, true); await rest(60); const how = await world.load(stage(second), ground, () => {}).then(() => 'loaded', e => String(e)); line.before = null;
      expect([first, second, wait, how]).toEqual([first, second, wait, 'loaded']); await quiet(); expect(here()).toEqual(all(second)); expect(world.r.flora!.kinds.map(k => k.name).sort()).toEqual([...kindsOf(second)].sort());
    }
  } finally { g.Image = had; line.before = null; }
  expect(card.wrong).toEqual([]);
}, 60000);

test('a small card holds the plants of one place', async () => {
  room.small = true; await open(); let before = false;
  for (const p of [...PLACES, 'glen', 'col', 'glen'] as PlaceId[]) { await go(stage(p), false, before); before = true; expect([p, ...here()]).toEqual([p, ...all(p)]); }
  world.expect(stage('jarvi').spec, false); await quiet(); world.frame(scene); expect(here()).toEqual(all('glen')); world.expect(stage('terra').spec, true); await quiet(); world.frame(scene); await go(stage('terra')); expect(here()).toEqual(all('terra'));
  expect(most).toBe(1); expect(card.wrong).toEqual([]);
}, 60000);

test('the snow spruces at the track stay on the card until the next road is on the screen', async () => {
  const track = makeTrack();
  try {
    for (const small of [false, true]) {
      room.small = small; await open();
      await go({ ...flat, spec: track.spec, scatter: track.scatter });
      world.expect(stage('terra').spec, false); await quiet(); world.frame(scene);
      expect(card.wrong).toEqual([]);
      for (const k of world.r.flora!.kinds) for (const t of Object.values(k.tex)) expect((t.col.handle as any).gone).toBe(false);
      await go(stage('terra'), false, true); expect(card.wrong).toEqual([]);
    }
  } finally { room.small = false; }
}, 30000);
