import { expect, test } from 'bun:test';
import { brotliCompressSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { BodyKit, face } from '../../src/gfx/monsters/body.ts';
import { paper, Signs } from '../../src/gfx/monsters/sign.ts';
import { marks } from '../../src/gfx/monsters/names.ts';
import { Press } from '../../src/gfx/monsters/press.ts';

test('a cut keeps its hole and a curved stripe prints with smooth edges', () => {
  const p = new Press();
  p.add('0 0 50 0 50 50 0 50/12 12 38 12 38 38 12 38');
  p.print(0xff8040, 2, 0x102030, 1, 0xffffff);
  p.add('2 5Q25 -3 47 5', 1.5);
  p.print(0xffffff);
  const out = p.run(120, 120);
  const pixel = (x: number, y: number) => out.slice((y * 120 + x) * 4, (y * 120 + x + 1) * 4);
  expect([...pixel(60, 60)]).toEqual([0, 0, 0, 0]);
  expect([...pixel(20, 60)]).toEqual([255, 128, 64, 255]);
  expect(out.some((v, i) => i % 4 === 3 && v > 0 && v < 255)).toBeTrue();
});

test('each drawing leaves a different readable silhouette and fits on the sheet', () => {
  const prints = new Set<number>();
  for (const [ratio, draw] of Object.values(marks)) {
    const p = new Press();
    draw(p);
    const pixels = p.run(480, Math.round(480 / ratio));
    let filled = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 127) filled++;
    expect(filled * 4 / pixels.length).toBeGreaterThan(.25);
    expect(filled * 4 / pixels.length).toBeLessThan(.95);
    prints.add(Bun.hash.crc32(pixels));
  }
  expect(prints.size).toBe(Object.keys(marks).length);
  const bytes = (file: string) => brotliCompressSync(readFileSync('src/gfx/monsters/' + file + '.ts')).length;
  expect(bytes('names')).toBeLessThan(1500 * prints.size);
  expect(bytes('press')).toBeLessThan(3000);
});

test('a matched pair shares one print across all three models and keeps its soft edge when repainted', () => {
  const sheet = new Signs();
  const first = sheet.reserve('accent', [3, 3 / marks.hedge[0]], p => p.name('hedge'));
  for (const lod of [1, 2, 0]) {
    const k = new BodyKit('sixpence', lod, sheet);
    k.both(s => k.name(face(s), [s, 2.3, 0], 3, 'hedge', 'accent'));
    const signs = k.finish().flatMap(n => n.parts).filter(p => p.material === 'paint');
    expect(signs).toHaveLength(2);
    for (const sign of signs) expect(sign.uv![40] * paper).toBe(first.x);
    expect(sheet.reserve('accent', [3, 3 / marks.hedge[0]], p => p.name('hedge'))).toBe(first);
  }
  const second = sheet.reserve('#804020', [3, .47], p => p.name('hedge'));
  expect(second.y + second.h).toBeLessThan(first.y);
  const { mask, decals } = sheet.print(14, true);
  let clear = 0, edges = 0, opaque = 0;
  for (let i = 0; i < first.w; i++) for (let j = 0; j < first.h; j++) {
    const pixel = (paper * (first.y + j) + first.x + i) * 4;
    const alpha = decals[pixel + 3];
    if (alpha === 255) opaque++;
    else if (alpha) edges++;
    else clear++;
    if (mask[pixel + 2] !== 255 || decals[pixel + 3 + (second.y - first.y) * paper * 4] !== 255) throw Error('Lost the paint under a name.');
  }
  expect(clear).toBeGreaterThan(1000);
  expect(edges).toBeGreaterThan(1000);
  expect(opaque).toBeGreaterThan(1000);
  expect(() => sheet.reserve('primary', [3, .47], p => p.name('triple', 10, 0, 95, 80))).toThrow('whole name');
});

test('the small umbrella panels use the gaps left by the large ones without moving a print', () => {
  const sheet = new Signs();
  const name = sheet.reserve('#914eba', [3.98, .936], p => p.name('graham', 4, 11, 92, 78));
  const pieces = [[.65, .393], [.748, .184], [2, .245], [.455, .314], [.748, .4], [1.5, .5], [.23, .31], [.23, .31], [.136, .078]];
  const jobs = pieces.map(([w, h], i) => sheet.reserve(i % 2 ? 'primary' : 'accent', [w, h], () => {}));
  expect(jobs[6].y).toBeLessThan(jobs[5].y);
  for (const a of jobs) {
    expect(a.y + a.h).toBeLessThan(name.y);
    for (const b of jobs) if (a !== b) {
      expect(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h).toBeTrue();
    }
  }
});

test('a wash of paint stops at the same edge as the outline, including past the edge of the sign', () => {
  function sample(box: boolean) {
    const sheet = new Signs();
    sheet.reserve('secondary', [.23, .32], p => {
      for (const [x, y, w, h] of [[-.5, 80, 110, 43], [11, 73, 20, -50], [50, 17, 30, 21]]) {
        if (box) p.box('#1975b5', x, y, w, h);
        else p.fill('#1975b5', [x, y], [x + w, y], [x + w, y + h], [x, y + h]);
      }
    });
    return sheet.print();
  }
  const a = sample(true), b = sample(false);
  expect(Buffer.compare(a.decals, b.decals)).toBe(0);
  expect(Buffer.compare(a.mask, b.mask)).toBe(0);
});
