import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { sizeOfWebP } from '../../src/shared/book.ts';
import { AIRS, GROUNDS } from '../../src/gfx/places.ts';
import { GROUND_POINTS, pointsOf, underWheels } from '../../src/gfx/roads.ts';
import { NIGHT_POINTS } from '../../src/gfx/sky.ts';
import { BESIDE, grounds, grown, needed, onAMetre, skies } from '../../tools/fineness.ts';
import { lighter, sizeOf } from '../../tools/lighter.ts';

/** a flat square, so many metres wide, wearing so much of the picture along each side */
const square = (wide: number, of: number) => ({ position: Float32Array.of(0, 0, 0, wide, 0, 0, wide, 0, wide, 0, 0, wide), uv: Float32Array.of(0, 0, of, 0, of, of, 0, of), index: Uint32Array.of(0, 1, 2, 0, 2, 3) });
test('how much of a picture lies on a square metre: the middle of the surface counts, not a scrap of it', () => {
  expect(onAMetre([square(1, 1)])).toBeCloseTo(1); expect(onAMetre([square(2, 1)])).toBeCloseTo(0.25); expect(onAMetre([square(1, 0.5)])).toBeCloseTo(0.25);
  expect(onAMetre([square(0.1, 1), square(2, 1)])).toBeCloseTo(0.25); expect(onAMetre([{ ...square(1, 1), uv: null }])).toBe(0); expect(onAMetre([])).toBe(0);
});

test('a road keeps all its points, and beside it no point of the ground covers more than on the coarsest road', () => {
  const looks = Object.values(GROUNDS), m = grounds(looks), roads = new Set(looks.flatMap(l => l.layers.filter(underWheels).map(x => x.name))); expect(m.size).toBeGreaterThan(40); for (const n of roads) expect(`${n} ${m.get(n)}`).toBe(`${n} ${pointsOf(n)}`);
  for (const { layers } of looks) for (const l of layers) { const n = m.get(l.name)!; expect(`${l.name} ${n % 128 === 0 && (n === pointsOf(l.name) || l.size * 1000 / n <= BESIDE)}`).toBe(`${l.name} true`); }
  expect([m.get('moss'), m.get('heath'), m.get('rock_grey')]).toEqual([512, 768, 1024]);
  const layer = (name: string, size: number) => ({ name, size, bump: 1 }), road = ['a', 'b', 'c'].map(n => layer(n, 1)); expect(grounds([{ layers: [...road, layer('turf', 1), layer('turf', 2.5)] }]).get('turf')).toBe(640); expect(grounds([{ layers: [...road, layer('turf', 1)] }, { layers: [layer('turf', 1)] }]).get('turf')).toBe(GROUND_POINTS);
  expect(grounds([{ layers: [...road, { ...layer('turf', 1), road: true }] }]).get('turf')).toBe(GROUND_POINTS);
});
/** a shader once its #ifdefs have been answered */
const answered = (text: string, defines: object): string => {
  const open: { here: boolean; done: boolean }[] = [], ask = (what: string) => /^!?defined\(\w+\)$/.test(what) ? /\w+(?=\))/.exec(what)![0] in defines !== what.startsWith('!') : null;
  return text.split('\n').filter(line => {
    const [, word, what] = /^\s*#(ifdef|ifndef|if|elif|else|endif)\b\s*([^/]*?)\s*(?:\/\/.*)?$/.exec(line) ?? []; if (!word) return open.every(o => o.here); if (word === 'endif') { open.pop(); return false; }
    const yes = word === 'ifdef' ? what in defines : word === 'ifndef' ? !(what in defines) : word === 'else' ? true : ask(what); if (yes === null) throw new Error(`cannot answer ${line}`);
    if (word.startsWith('if')) open.push({ here: yes, done: yes }); else { const o = open[open.length - 1]; o.here = yes && !o.done; o.done ||= yes; } return false;
  }).join('\n');
};
test('whatever the shader of a place lays on its road says that it lies there', () => {
  for (const [place, { layers, head, defines }] of Object.entries(GROUNDS)) {
    const code = answered(head, defines), laid = new Set<number>(); for (const [, k, what] of code.matchAll(/w\[(\d)\] \+?= ([^;]*);/g)) if (/\b(road|tar|trodden|bareTar|bareLane|bareEarth)\b/.test(what)) laid.add(+k);
    expect(`${place} ${laid.size > 0}`).toBe(`${place} true`); for (const k of laid) expect(`${place} ${k} ${underWheels(layers[k], k)}`).toBe(`${place} ${k} true`);
  }
  // in open country one drives wherever one likes, only not up a wall of rock
  for (const place of ['dunes', 'storm', 'salt'] as const) GROUNDS[place].layers.forEach((l, i) => expect(`${place} ${l.name} ${underWheels(l, i)}`).toBe(`${place} ${l.name} ${l.name !== 'rock_red'}`));
});

const A = join(import.meta.dir, '../../assets'), all = ['plants', 'rocks', 'animals'].flatMap(d => (readdirSync(join(A, d), { recursive: true }) as string[]).map(f => relative('.', join(d, f)).replaceAll('\\', '/'))).filter(f => /\.\w+$/.test(f));
const read = (f: string) => new Uint8Array(readFileSync(join(A, f))), size = (f: string) => f.endsWith('.webp') ? sizeOfWebP(read(f)) : sizeOf(read(f));
test('pictures finer than anybody can see get as few points as that takes; those of trunks, cliffs and tall trees stay', () => {
  const m = needed(all, read, size); expect(m.size).toBeGreaterThan(20);
  for (const [f, n] of m) expect(`${f} ${n % 64 === 0 && n >= 128 && n < Math.max(...size(f))}`).toBe(`${f} true`);
  expect(m.get('plants/tex/heather_nrm.jpg')).toBe(768); expect(m.get('plants/tex/birch_bark_nrm.jpg')).toBe(704); for (const f of ['plants/tex/pine_col.webp', 'plants/tex/scots_bark_nrm.jpg', 'rocks/tex/rock_face_01_nrm.jpg', 'rocks/tex/rock_face_01_col.webp']) expect(m.has(f)).toBe(false);
});

test('the larger a plant or stone stands beside a road, the more points it gets, and what is low gets more than what is tall', () => {
  const large = grown(); expect(large.get('heather')).toBeCloseTo(1.65); expect(large.get('boulder_a')).toBeCloseTo(2.125); // a place says 1.5 and 1.7; scatter.ts lets some of them grow by a tenth and a quarter
  const at = (by: number) => needed(all, read, size, {}, new Map([['heather', by]])).get('plants/tex/heather_nrm.jpg')!; expect(at(1.5)).toBeGreaterThan(at(1) * 1.4); expect(at(1.5)).toBeLessThanOrEqual(at(1) * 1.5 + 64); expect(at(1.7)).toBeGreaterThan(at(2)); // twice its size it is taller than a metre
  // what somebody puts down by hand may be larger than in any wood
  expect(grown(['wall_a', 'thrift_01', 'kopje_01']).get('wall_a')).toBe(1.3); expect(large.get('thrift_01')).toBe(1.8); expect(grown(['kopje_01']).has('kopje_01')).toBe(false);
});

test('only a sky that nobody ever sees without strong northern lights comes small', async () => {
  expect([...skies([{ sky: 'a', aurora: 1 }, { sky: 'b', aurora: 0.4 }, { sky: 'c', aurora: 0.9 }, { sky: 'c' }])]).toEqual([['a', NIGHT_POINTS]]);
  const m = skies(Object.values(AIRS)); expect([...m.keys()].sort()).toEqual(['fjell_night', 'noel_eve', 'noel_night']);
  if (!Bun.which('magick')) return; const files = ['sky/fjell_night_base.jpg', 'sky/fjell_night_gain.jpg'], { files: got, gone, renamed } = await lighter(files, read);
  expect([...gone].sort()).toEqual(files); for (const f of files) { const [w, h] = sizeOfWebP(got.get(renamed[f]!)!); expect(`${f} ${w} ${h}`).toBe(`${f} ${NIGHT_POINTS} ${NIGHT_POINTS / 2}`); }
});

test('whoever wears a picture largest decides, also under another name', () => {
  const table = JSON.parse(new TextDecoder().decode(read('plants/plants.json'))), of = (n: string) => table.variants.find((v: { name: string }) => v.name === n), bush = of('heather'), tree = of('scots_pine_01'), twin = 'plants/tex/twin_nrm.jpg';
  const two = (materials: unknown) => new TextEncoder().encode(JSON.stringify({ variants: [bush, { ...tree, materials }] })), files = ['plants/plants.json', 'plants/' + bush.file, 'plants/' + tree.file, 'plants/' + bush.materials.leaf.normal], ask = (materials: unknown, same: Record<string, string> = {}) => needed([...files, ...Object.keys(same)], f => f === 'plants/plants.json' ? two(materials) : read(f), size, same).get('plants/' + bush.materials.leaf.normal);
  expect(ask({})).toBe(768); expect(ask({ leaf: { normal: bush.materials.leaf.normal } })).toBeUndefined(); expect(ask({ leaf: { normal: 'tex/twin_nrm.jpg' } }, { [twin]: 'plants/' + bush.materials.leaf.normal })).toBeUndefined();
});
