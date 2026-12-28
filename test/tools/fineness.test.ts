import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { sizeOfWebP } from '../../src/shared/book.ts';
import { AIRS, GROUNDS } from '../../src/gfx/places.ts';
import { GROUND_POINTS } from '../../src/gfx/roads.ts';
import { NIGHT_POINTS } from '../../src/gfx/sky.ts';
import { BESIDE, grounds, needed, onAMetre, ROAD, skies } from '../../tools/fineness.ts';
import { lighter, sizeOf } from '../../tools/lighter.ts';

/** a flat square, so many metres wide, wearing so much of the picture along each side */
const square = (wide: number, of: number) => ({ position: Float32Array.of(0, 0, 0, wide, 0, 0, wide, 0, wide, 0, 0, wide), uv: Float32Array.of(0, 0, of, 0, of, of, 0, of), index: Uint32Array.of(0, 1, 2, 0, 2, 3) });
test('how much of a picture lies on a square metre: the middle of the surface counts, not a scrap of it', () => {
  expect(onAMetre([square(1, 1)])).toBeCloseTo(1); expect(onAMetre([square(2, 1)])).toBeCloseTo(0.25); expect(onAMetre([square(1, 0.5)])).toBeCloseTo(0.25);
  expect(onAMetre([square(0.1, 1), square(2, 1)])).toBeCloseTo(0.25); expect(onAMetre([{ ...square(1, 1), uv: null }])).toBe(0); expect(onAMetre([])).toBe(0);
});

test('no point of a road covers more than three millimetres where the card has points for that, and beside it none covers more than on the coarsest road', () => {
  const looks = Object.values(GROUNDS), m = grounds(looks); expect(m.size).toBeGreaterThan(40);
  for (const { layers } of looks) layers.forEach((l, i) => { const n = m.get(l.name)!; expect(`${l.name} ${n % 128 === 0 && (n === GROUND_POINTS || l.size * 1000 / n <= (i < 3 ? ROAD : BESIDE))}`).toBe(`${l.name} true`); });
  expect([m.get('gravel_wet_grey'), m.get('gravel_pale'), m.get('snow_packed'), m.get('coast_tarmac')]).toEqual([640, 768, 896, 1024]);
  expect([m.get('moss'), m.get('heath'), m.get('rock_grey')]).toEqual([512, 768, 1024]);
  const layer = (name: string, size: number) => ({ name, size, bump: 1 }), road = ['a', 'b', 'c'].map(n => layer(n, 1)); expect(grounds([{ layers: [...road, layer('turf', 1), layer('turf', 2.5)] }]).get('turf')).toBe(640); expect(grounds([{ layers: [...road, layer('turf', 1)] }, { layers: [layer('turf', 1)] }]).get('turf')).toBe(384);
});

const A = join(import.meta.dir, '../../assets'), all = ['plants', 'rocks', 'animals'].flatMap(d => (readdirSync(join(A, d), { recursive: true }) as string[]).map(f => relative('.', join(d, f)).replaceAll('\\', '/'))).filter(f => /\.\w+$/.test(f));
const read = (f: string) => new Uint8Array(readFileSync(join(A, f))), size = (f: string) => f.endsWith('.webp') ? sizeOfWebP(read(f)) : sizeOf(read(f));
test('pictures finer than anybody can see get as few points as that takes; those of trunks, cliffs and tall trees stay', () => {
  const m = needed(all, read, size); expect(m.size).toBeGreaterThan(20);
  for (const [f, n] of m) expect(`${f} ${n % 64 === 0 && n >= 128 && n < Math.max(...size(f))}`).toBe(`${f} true`);
  expect(m.get('plants/tex/heather_nrm.jpg')).toBe(384); for (const f of ['plants/tex/pine_col.webp', 'plants/tex/scots_bark_nrm.jpg', 'rocks/tex/rock_face_01_nrm.jpg', 'rocks/tex/rock_face_01_col.webp']) expect(m.has(f)).toBe(false);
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
  expect(ask({})).toBe(384); expect(ask({ leaf: { normal: bush.materials.leaf.normal } })).toBeUndefined(); expect(ask({ leaf: { normal: 'tex/twin_nrm.jpg' } }, { [twin]: 'plants/' + bush.materials.leaf.normal })).toBeUndefined();
});
