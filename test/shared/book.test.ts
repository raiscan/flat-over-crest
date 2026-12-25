import { expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { bind, page, sizeOfWebP } from '../../src/shared/book.ts';

const text = (s: string) => [...s].map(c => c.charCodeAt(0)), u32 = (n: number) => [n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24], chunk = (kind: string, inside: number[]) => [...text(kind), ...u32(inside.length), ...inside, ...inside.length & 1 ? [0] : []];
const file = (...chunks: number[][]) => { const all = chunks.flat(); return Uint8Array.from([...text('RIFF'), ...u32(4 + all.length), ...text('WEBP'), ...all]); };
/** the head of a lossy picture, of one without loss, and of one with opacity, a note and a colour profile */
const lossy = (w: number, h: number, ...more: number[]) => chunk('VP8 ', [0, 0, 0, 0x9d, 1, 0x2a, w & 255, w >> 8, h & 255, h >> 8, ...more]), exact = (w: number, h: number) => { const v = w - 1 | h - 1 << 14; return chunk('VP8L', [0x2f, ...u32(v), 7, 7]); };
const extra = (w: number, h: number) => chunk('VP8X', [0x30, 0, 0, 0, ...u32(w - 1).slice(0, 3), ...u32(h - 1).slice(0, 3)]);

test('pictures bound to a book come out as they went in; notes and profiles stay behind', () => {
  const plain = file(lossy(640, 300, 1, 2, 3)), sharp = file(exact(33, 2000)), clear = file(extra(512, 256), chunk('ICCP', [1, 2, 3]), chunk('ALPH', [5, 6, 7]), lossy(512, 256, 9), chunk('EXIF', [8]));
  expect([plain, sharp, clear].map(sizeOfWebP)).toEqual([[640, 300], [33, 2000], [512, 256]]); const { book, parts } = bind([plain, sharp, clear]), out = parts.map(([a, b]) => page(book.subarray(a, b)));
  expect(sizeOfWebP(book)).toEqual([640, 2000]); expect(out[0]).toEqual(plain); expect(out[1]).toEqual(sharp); expect(out[2]).toEqual(file([...chunk('VP8X', [0x10, 0, 0, 0, 255, 1, 0, 255, 0, 0])], chunk('ALPH', [5, 6, 7]), lossy(512, 256, 9)));
  expect(new DataView(book.buffer).getUint32(4, true)).toBe(book.length - 8); expect(() => bind([Uint8Array.from(text('not a picture at all'))])).toThrow();
});

const real = existsSync('assets/ground') ? readdirSync('assets/ground').filter(f => f.endsWith('.webp')).slice(0, 3) : [];
if (real.length) test('and so do real ones, byte for byte', () => { const files = real.map(f => new Uint8Array(readFileSync('assets/ground/' + f))), { book, parts } = bind(files); parts.forEach(([a, b], i) => { const p = page(book.subarray(a, b)); expect(sizeOfWebP(p)).toEqual(sizeOfWebP(files[i])); expect(Buffer.from(files[i]).includes(Buffer.from(p.subarray(12)))).toBe(true); }); });
