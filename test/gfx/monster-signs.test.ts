import { expect, spyOn, test } from 'bun:test';
import { brotliCompressSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { BodyKit, face, type Sign, type V } from '../../src/gfx/monsters/body.ts';
import { paper, Signs } from '../../src/gfx/monsters/sign.ts';
import { marks } from '../../src/gfx/monsters/names.ts';
import { Press } from '../../src/gfx/monsters/press.ts';
import fullfat from '../../src/gfx/monsters/bodies/fullfat.ts';
import pickup from '../../src/gfx/monsters/bodies/pickup.ts';
import { checkBody } from '../../tools/monster-check.ts';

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
    const small = p.run(60, Math.round(60 / ratio)), alpha = small.filter((_, i) => i % 4 === 3);
    prints.add(Bun.hash.crc32(alpha));
    expect(brotliCompressSync(draw.toString()).length).toBeLessThan(1500);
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

test('the pale rim reaches below the transparent edge for the smaller livery', () => {
  const p = new Press();
  p.add('0 0 20 0 20 20 0 20');
  p.print(0xf85a27, 2, 0x1c1213, 1, 0xffebb8);
  const rgba = p.run(56, 56), at = (28 * 56 + 1) * 4;
  expect([...rgba.slice(at, at + 8)]).toEqual([255, 235, 184, 0, 255, 235, 184, 255]);
});

test('taking off the race number leaves even the transparent edge of the name alone', () => {
  const sheet = new Signs();
  sheet.reserve('primary', [.43, .27], p => { p.numbered = true; });
  const { y, h } = sheet.reserve('primary', [3, .54], p => p.name('triple'));
  // The smaller livery samples four texels at a time. Even the colour under zero alpha contributes.
  const panel = (plain: boolean) => sheet.print(14, plain).decals.subarray(y * paper * 4, (y + h) * paper * 4);
  expect(Buffer.compare(panel(true), panel(false))).toBe(0);
});

test('the milk float shares the ink across the light box and the longer side panel', () => {
  const sheet = new Signs(), run = spyOn(Press.prototype, 'run');
  try {
    for (const lod of [1, 2, 0]) fullfat.draw(new BodyKit('stilts', lod, sheet));
    sheet.print();
    expect(run).toHaveBeenCalledTimes(1);
  } finally { run.mockRestore(); }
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
    sheet.reserve('primary', [.24, .29], p => {
      // The two legs of a clipped arch leave a gap in the same row.
      if (box) {
        p.box('accent', -5, -10, 110, 35);
        p.box('accent', -5, 25, 30, 90);
        p.box('accent', 75, 25, 30, 90);
      } else {
        p.fill('accent', [-5, -10], [105, -10], [105, 115], [75, 115], [75, 25], [25, 25], [25, 115], [-5, 115]);
      }
      // Reuse the same rows for a new colour in the gap, drawn the other way round.
      if (box) p.box('#d8b647', 40, 40, 20, 30);
      else p.fill('#d8b647', [40, 40], [40, 70], [60, 70], [60, 40]);
    });
    return sheet.print();
  }
  const a = sample(true), b = sample(false);
  expect(Buffer.compare(a.decals, b.decals)).toBe(0);
  expect(Buffer.compare(a.mask, b.mask)).toBe(0);
});

test('the lamps on the spring sit over their printed sockets on both sides of the dodgem', () => {
  const sheet = new Signs(), size: [number, number] = [3.139, .537], ground = '#111322';
  const { x, y, w, h } = sheet.reserve(ground, size, p => p.name('nobumping'));
  const { decals } = sheet.print();
  for (const lod of [0, 1, 2]) {
    const k = new BodyKit('stilts', lod, sheet);
    k.spring('ring', [0, 2.208, .172], {}, () => k.both(s => k.name(face(s), [1.628 * s, 2.208, .172], size, 'nobumping', ground)));
    const ring = k.finish().find(n => n.name === 'spring_ring')!;
    const lights = ring.parts.find(p => p.material === 'bulb_fff3bb')!;
    expect(lights.index.length / 3).toBe([5088, 2120, 324][lod]);
    const pos = lights.position, centres = [0, 0];
    // The poles span the lens, which is at most 14 mm proud. Work back from its centre to the sheet.
    for (let i = 0; i < pos.length; i += 3 * [14, 7, 5][lod]) {
      const side = Math.sign(pos[i]);
      centres[side > 0 ? 1 : 0]++;
      if (Math.max(Math.abs(pos[i]), Math.abs(pos[i + 3])) > 1.642) throw Error('Lamp beyond the rubber.');
      const u = .5 - side * pos[i + 2] / size[0], v = .5 - pos[i + 1] / size[1];
      const pixel = (paper * (y + Math.floor(v * h)) + x + Math.floor(u * w)) * 4;
      if (decals[pixel] < 225 || decals[pixel + 1] < 156 || decals[pixel + 2] < 80) throw Error('Lamp off its socket.');
    }
    expect(centres).toEqual(lod === 2 ? [27, 27] : [106, 106]);
  }
});

test('the saw follows the ink but leaves a solid bridge, two brackets and a plain back', () => {
  const sheet = new Signs(), size: [number, number] = [3.1, .62];
  const { x, y, w, h } = sheet.reserve('accent', size, p => p.name('triple'));
  for (const lod of [0, 1, 2]) {
    const k = new BodyKit('pogo', lod, sheet);
    k.name('right', [1.32, 2.6, 0], size, 'triple', 'accent', 'cut');
    const { parts } = k.finish()[0];
    expect(parts.find(p => p.material === 'metal_dark')?.index.length).toBe(72);
    const p = parts.find(p => p.material === 'paint')!, uv = p.uv!;
    const heights = new Set<number>();
    for (let i = 0; i < p.position.length; i += 3) {
      const u = (paper * uv[2 * i / 3] - x) / w, v = (paper * uv[2 * i / 3 + 1] - y) / h;
      if (p.position[i] < 1.31) {
        expect(p.position[i]).toBeCloseTo(1.284, 5);
        expect([u, v]).toEqual([0, 0]);
      } else if (u || v) {
        const height = p.position[i + 1] - 2.6;
        expect(Math.abs(height)).toBeGreaterThan(.04);
        expect(height).toBeCloseTo(size[1] * (.5 - v), 5);
        expect(p.position[i + 2]).toBeCloseTo(size[0] * (.5 - u), 5);
        heights.add(height);
      }
    }
    expect(heights.size).toBeGreaterThan(4);
  }
  const before = sheet.print().decals;
  expect(Buffer.compare(before, sheet.print().decals)).toBe(0);
  const models = checkBody({ ...pickup, frames: ['stilts'], draw(k) {
    pickup.draw(k);
    k.name('right', [1.207, 2.343, .87], 3.263, 'triple', '#471532', 'cut');
    k.name('left', [-1.207, 2.343, .87], 3.263, 'triple', '#471532', (u, v) => .18 * u * (1 - u) + .033 * Math.sin(u * 31 + v * 1.5));
  } }, 0);
  expect(models).toHaveLength(3);
});

test('overlapping feathers meet at the same place in one name and leave the reverse plain', () => {
  const k = new BodyKit('pogo', 0), size: [number, number] = [2, 1];
  const draw = (pen: Sign) => pen.name('numbernine', 3, 33, 94, 34);
  const { x, y, w, h } = k.signs.reserve('primary', size, draw);
  k.project(([, a, z]) => [(1 - z) / 2, .2 + .6 * (3 - a)], () => {
    for (const start of [-.25, .25]) {
      const rows = [3, 2].map(a => [start, start + .5, start + 1].map((u): V => [1, a, 1 - 2 * u]));
      k.drape(rows, size, 'primary', draw, .02);
    }
  });
  const p = k.finish()[0].parts[0], uv = p.uv!;
  let ink = 0;
  for (let i = 0; i < p.position.length; i += 3) {
    const u = (paper * uv[2 * i / 3] - x) / w, v = (paper * uv[2 * i / 3 + 1] - y) / h;
    if (!u && !v) continue;
    expect(p.position[i]).toBe(1);
    expect(u).toBeCloseTo(Math.max(0, Math.min(1, (1 - p.position[i + 2]) / 2)), 5);
    expect(v).toBeCloseTo(.2 + .6 * (3 - p.position[i + 1]), 5);
    ink++;
  }
  expect(ink).toBe(12);
});

test('a curved name wraps outwards and reads from the left on either flank', () => {
  const k = new BodyKit('pogo', 0);
  k.both(s => k.name(face(s), [s, 2.52, .3], 3, 'wobbly', 'primary', u => .52 * u * (1 - u)));
  const p = k.finish()[0].parts.find(p => p.material === 'paint')!;
  for (const s of [-1, 1]) {
    const x = p.position.filter((_, i) => i % 3 === 0).map(a => a * s);
    expect(Math.max(...x)).toBeCloseTo(1.13, 5);
    const corners = p.uv!.filter((_, i) => i % 2 === 0);
    const left = Array.from(x).findIndex((value, i) => value > .99 && corners[i] === Math.min(...corners));
    expect(p.position[left * 3 + 2]).toBeCloseTo(.3 + s * 1.5, 5);
  }
});

test('round strokes keep their caps and the full width of a stripe at every angle', () => {
  const sheet = new Signs(), lines: [number, number, number, number, number][] = [
    [8, -2, 25, 84, 25], [12, 94, 38, 94, 86], [5, 7, 79, 81, 40], [20, 18, 13, 18, 13],
    [2, 81, 13, 71, 33], [13, 44, 97, 52, 59], [5, 37, -7, -11, 84], [11, 5, 54, 86, 58],
  ];
  const { x, y, w, h } = sheet.reserve('primary', [.4, .29], p => {
    for (const [width, a, b, c, d] of lines) p.line('#ffffff', width, [a, b], [c, d]);
  });
  const { decals } = sheet.print();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const hit = lines.some(([width, a, b, c, d]) => {
      const u = i + .5 - a * w / 100, v = j + .5 - b * h / 100;
      const l = (c - a) * w / 100, t = (d - b) * h / 100;
      const f = Math.max(0, Math.min(1, (u * l + v * t) / (l * l + t * t || 1)));
      return Math.hypot(u - f * l, v - f * t) <= width * h / 200;
    });
    if (hit !== !!decals[((y + j) * paper + x + i) * 4 + 3]) throw Error('Missed a stroke at ' + i + ', ' + j);
  }
});

test('the estate board has one print with a vermilion strip above the name', () => {
  const k = new BodyKit('sixpence', 1);
  k.both(s => k.name(face(s), [1.42 * s, 2.36, .71], [2.68, .78], 'movinghouse', '#17294b'));
  const { x, y, w, h } = k.signs.reserve('#17294b', [2.68, .78], p => p.name('movinghouse', 0, 0, 100, 100));
  const { decals } = k.signs.print();
  for (const p of k.finish()[0].parts) {
    expect(p.uv![41] * paper).toBe(y + h);
    expect(p.uv![44] * paper).toBe(x + w);
  }
  const rgb = (u: number, v: number) => {
    const i = (paper * (y + Math.round(h * v)) + x + Math.round(w * u)) * 4;
    return Array.from(decals.subarray(i, i + 3));
  };
  for (const u of [.01, .99]) {
    expect(rgb(u, .18)).toEqual([203, 55, 40]);
    expect(rgb(u, .24)).toEqual([23, 41, 75]);
  }
});
