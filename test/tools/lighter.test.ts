import { expect, test } from 'bun:test';
import type { Cell } from '../../src/shared/files.ts';
import type { Node } from '../../src/gfx/glb.ts';
import { alike, carLayers, enough, fades, fit, fold, lightest, lowest, sheets, sizeOf } from '../../tools/lighter.ts';

test('paint and printed fabric keep their coordinates, even an unprinted helmet can drop them', () => {
  const part = (material: string) => ({ material, position: new Float32Array(3), normal: Float32Array.of(1, 0, 0), index: Uint32Array.of(0), uv: Float32Array.of(0.5, 0.25), color: Uint8Array.of(115, 72, 65, 255) });
  const [paint, cloth, metal, helmet] = ['paint', 'suit', 'metal', 'helmet'].map(part);
  const node = (name: string, parts: Node['parts']): Node => ({ name, parts, translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1 });
  carLayers([node('body', [paint, metal]), node('crew_driver.001', [helmet, cloth])], ['suit']);
  expect(paint).toEqual(part('paint')); expect(cloth.uv).toEqual(paint.uv); expect(helmet.uv).toBeNull();
  expect(helmet.color).toEqual(Uint8Array.of(115, 72, 0, 255));
  expect(metal.uv).toBeNull(); expect(metal.color).toEqual(Uint8Array.of(115, 72, 0, 255));
});

const picture = (kind: string, w: number, h: number, of: (x: number, y: number) => [number, number, number]) => { const rgb = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgb.set(of(x, y), (y * w + x) * 3); return { kind, w, h, rgb }; };
/** what the shader in gfx/folded.ts does, for whole points */
const cell = (c: Cell, grey: Uint8Array, W: number, u: number, v: number): number => c === null ? -1 : typeof c === 'number' ? c * 255 : grey[(c[1] + Math.floor(v * c[3])) * W + c[0] + Math.floor(u * c[2])];

test('channels laid side by side come back as they were; what follows or never changes is left out', () => {
  const bump = (x: number, y: number): [number, number, number] => { const a = (x % 9 - 4) / 9, b = (y % 7 - 3) / 9; return [a, b, Math.sqrt(1 - a * a - b * b)].map(q => Math.round(q * 127.5 + 127.5)) as [number, number, number]; };
  const { folds: [n], w, h, grey } = fold('x', [picture('nrm', 32, 16, bump)]); expect([w, h]).toEqual([64, 16]); expect(n[5]).toBeNull();
  for (let y = 0; y < 16; y += 3) for (let x = 0; x < 32; x++) expect([n[3], n[4]].map(c => cell(c, grey, w, (x + 0.5) / 32, (y + 0.5) / 16))).toEqual(bump(x, y).slice(0, 2));
  const m = fold('x', [picture('mat', 16, 16, (x, y) => [x * 9, y * 9, 0])]); expect(m.folds[0][5]).toBe(0); expect([m.w, m.h]).toEqual([32, 16]); expect(cell(m.folds[0][4], m.grey, m.w, 0.5, 0.97)).toBe(135);
  const odd = fold('x', [picture('nrm', 16, 16, (x, y) => [x * 15, y * 15, x * y])]); expect(odd.folds[0][5]).not.toBeNull(); // not a bump map at all: then nothing follows
  const flat = fold('x', [picture('nrm', 16, 16, () => [128, 128, 255])]); expect(flat.w * flat.h).toBeGreaterThan(0); // a sheet is never empty
});

test('height, roughness and shade of a ground come at half the size, its bumps at the full one, and nothing overlaps', () => {
  const { folds, w, h } = fold('x', [picture('nrh', 1024, 1024, (x, y) => [x & 255, y & 255, x + y & 255]), picture('ra', 1024, 1024, (x, y) => [y & 127, x & 127, 9])]), cells = folds.flatMap(f => f.slice(3)).filter(Array.isArray) as [number, number, number, number][];
  expect(cells.map(c => c[2])).toEqual([1024, 1024, 512, 512, 512]); expect([w, h]).toEqual([2048, 1536]); expect(folds[0].slice(1, 3)).toEqual([1024, 1024]); expect(folds[1].slice(1, 3)).toEqual([512, 512]);
  for (const [i, a] of cells.entries()) { expect(a[0] + a[2] <= w && a[1] + a[3] <= h).toBe(true); for (const b of cells.slice(i + 1)) expect(a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]).toBe(false); }
});

test('what is larger than it may be is made smaller in one piece, and nothing is ever made larger', () => {
  expect(fit([2048, 2048], 1024)).toEqual([1024, 1024, ['-filter', 'Lanczos', '-resize', '1024x1024!']]); expect(fit([1536, 768], 1024).slice(0, 2)).toEqual([1024, 512]); expect(fit([1024, 1024], 1024)).toEqual([1024, 1024, []]); expect(fit([512, 256], 1024)).toEqual([512, 256, []]); expect(fit([4096, 4096])).toEqual([4096, 4096, []]);
});

test('a soft relief has to be kept better than a rough one, and its grain may not be smoothed away', () => {
  const W = 64, noise = (seed: number) => { let s = seed; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5; }, map = (strong: number) => { const r = noise(1); return Uint8Array.from({ length: W * W }, () => 128 + r() * strong); }, worse = (p: Uint8Array, by: number) => { const r = noise(2); return p.map(x => x + r() * by); }, all: [number, number, number, number][] = [[0, 0, W, W]];
  const rough = map(200), soft = map(30); expect(enough(rough, worse(rough, 30), W, all, 0.36)).toBe(true); expect(enough(soft, worse(soft, 30), W, all, 0.36)).toBe(false); expect(enough(soft, worse(soft, 6), W, all, 0.36)).toBe(true);
  // a soft corner between rough stones counts too: one tile of four
  const mixed = rough.map((x, i) => i % W < 32 && i < W * 32 ? 128 + (x - 128) / 12 : x); expect(enough(mixed, worse(mixed, 24), W, all, 0.36)).toBe(false); expect(enough(mixed, worse(mixed, 24), W, all, 9)).toBe(true); // which only counts on the ground
  const smooth = soft.map((x, i) => Math.round(128 + (x - 128) * 0.85)); expect(enough(soft, smooth, W, all, 0.36)).toBe(false); expect(enough(map(2), new Uint8Array(W * W).fill(128), W, all, 0.36)).toBe(true); // a flat one has nothing to lose
});

test('the lowest quality that is good enough is found in a handful of tries; where none is, the best has to do', async () => {
  const tried: number[] = [], from = (least: number, limit: number, most?: number) => lowest(least, async q => { tried.push(q); return q >= limit; }, most);
  expect(await from(40, 0)).toBe(40); expect(await from(40, 73)).toBe(74); expect(await from(50, 41)).toBe(50); expect(await from(72, 82)).toBe(82); expect(tried.length).toBeLessThanOrEqual(4 * 5); expect(Math.min(...tried)).toBeGreaterThanOrEqual(40);
  tried.length = 0; expect(await from(50, 99)).toBe(88); expect(Math.min(...tried)).toBeGreaterThanOrEqual(50); expect(await from(40, 99, 60)).toBe(60); expect(await from(40, 45, 60)).toBe(46);
});
test('what travels has to be good enough itself, not only the quick encoding the search looked at', async () => {
  const packed: string[] = [], from = (short: number, most?: number) => { packed.length = 0; return lightest(40, async (q, ...how) => { if (!how.length) packed.push(String(q)); return Uint8Array.of(q, how.length ? 0 : short); }, async w => w[0] - w[1] >= 61, most); };
  expect([...await from(0)]).toEqual([62, 0]); expect(packed).toEqual(['62']); expect((await from(3))[0]).toBe(64); expect(packed).toEqual(['62', '64']); expect((await from(9, 66))[0]).toBe(66); // never better than the best
});
test('colours may lose a little beside their grain, and what is transparent does not count', () => {
  const W = 32, r = (() => { let s = 5; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5; })(), was = Uint8Array.from({ length: W * W * 4 }, (_, i) => i % 4 === 3 ? 255 : 128 + r() * 120), off = (by: number) => was.map((x, i) => i % 4 === 3 ? x : x + (r() > 0 ? by : -by));
  expect(alike(was, was, W)).toBe(true); expect(alike(was, off(6), W)).toBe(true); expect(alike(was, off(40), W)).toBe(false); const clear = was.map((x, i) => i % 4 === 3 ? 0 : x); expect(alike(clear, off(40), W)).toBe(true);
  // a little too blue all over: the brightness hardly tells, the tint does; brighter all over is no tint, and neither is noise
  const blue = was.map((x, i) => i % 4 === 2 ? x + 5 : x), bright = was.map((x, i) => i % 4 === 3 ? x : x + 5); expect(alike(was, blue, W)).toBe(true); expect(alike(was, blue, W, 1.4)).toBe(false); expect(alike(was, bright, W, 1.4)).toBe(true); expect(alike(was, off(6), W, 1.4)).toBe(true); expect(alike(clear, blue, W, 1.4)).toBe(true);
});

test('on even grey a spot of colour shows sooner than on a picture that is colourful itself', () => {
  const W = 128, paint = (blue: (tx: number, ty: number) => number) => Uint8Array.from({ length: W * W * 4 }, (_, i) => { const x = (i >> 2) % W, y = (i >> 2) / W | 0; return i % 4 === 3 ? 255 : 120 + (x * 7 + y * 13) % 17 + (i % 4 === 2 ? blue(x >> 5, y >> 5) : 0); });
  const spot = (tx: number, ty: number) => (tx + ty) % 2 * 3; expect(alike(paint(() => 0), paint(spot), W)).toBe(true); expect(alike(paint(() => 0), paint(spot), W, 1.4)).toBe(false); expect(alike(paint(tx => tx * 12), paint((tx, ty) => tx * 12 + spot(tx, ty)), W, 1.4)).toBe(true);
});

test('only pictures of numbers are laid out, and a ground takes its second one along; a WebP stays as it is, it may have more in it than bumps', () => {
  const s = sheets(['ground/mud_col.webp', 'ground/mud_nrh.jpg', 'ground/mud_ra.jpg', 'plants/tex/oak_nrm.jpg', 'plants/tex/oak_mat.jpg', 'car/x/tex/dash_col.webp', 'car/x/tex/paint_nrm.webp', 'sky/noon_base.jpg']);
  expect(s.map(q => q.files)).toEqual([['ground/mud_nrh.jpg', 'ground/mud_ra.jpg'], ['plants/tex/oak_nrm.jpg'], ['plants/tex/oak_mat.jpg']]);
  expect(sizeOf(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc0, 0, 17, 8, 1, 0, 2, 0, 3))).toEqual([512, 256]);
});

test('only the paint of a car mirrors: its relief is kept much better than that of cloth and rubber', () => {
  expect(sheets(['car/x/tex/paint_nrm.jpg', 'car/x/tex/suit_nrm.jpg', 'car/x/tex/tyre_nrm.jpg', 'car/x/tex/paint_nrm.webp'])).toEqual([{ files: ['car/x/tex/paint_nrm.jpg'], least: 92, most: 92 }, { files: ['car/x/tex/suit_nrm.jpg'], least: 40, most: 60 }, { files: ['car/x/tex/tyre_nrm.jpg'], least: 40, most: 60 }]);
});
test('print that is worn or fades away keeps every step of its opacity; letters with sharp edges do not need them', () => {
  const picture = (opacity: (i: number) => number) => Uint8Array.from({ length: 4096 }, (_, i) => i % 4 < 3 ? 90 : opacity(i >> 2));
  expect(fades(picture(i => i % 2 ? 255 : 0))).toBe(false); expect(fades(picture(i => i % 20 ? 255 : 128))).toBe(false); expect(fades(picture(() => 0))).toBe(false);
  expect(fades(picture(i => i % 256))).toBe(true); expect(fades(picture(i => i % 5 ? 0 : 60))).toBe(true); // a little dust here and there
});
test('the bumps of a place\'s own things and the cracks in lava are folded too; its rough side would only get heavier', () => {
  expect(sheets(['props/sakura_col.webp', 'props/sakura_nr.jpg', 'lava/crust_a.jpg', 'lava/crust_b.jpg'])).toEqual([{ files: ['props/sakura_nr.jpg'], least: 40, most: 60 }, { files: ['lava/crust_a.jpg'], least: 40, most: 60 }]);
});
