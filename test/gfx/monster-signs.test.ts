import { expect, test } from 'bun:test';
import { brotliCompressSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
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
