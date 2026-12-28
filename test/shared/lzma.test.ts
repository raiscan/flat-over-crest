import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { packNodes, unpackNodes } from '../../src/gfx/geo.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { plainOf, toLetters } from '../../src/shared/letters.ts';
import { sizesOf, unlzma } from '../../src/shared/lzma.ts';
import { LZMA, unpack } from '../../src/shared/unpack.ts';
import { lightModel, lightText } from '../../tools/lighter.ts';

/** made by 7-Zip out of `sample`: letters, repeats near and far, short and very long */
const PACKED = '4Ks/A1JdADYTiolXmHKZyF9D77aclfGVnsMnoF1rPQ8zIbWiKTpVH0MgdFTuJ6AmJ19io+zCyNHw6HAmldD/iI10Mnh4U4gExgp5bXts8mDNB2b35FVffDtQ77/p17NVwWnaFXPDkWgS3dojXPcfGMujnUkb5P930XzDilo06Zk8p6nz4Z2JxLFEuONFMNP9uuzagVPmTTeMDAWNgpmheN9K9jVpl/xkHWNHA39Rf1vNxWIdwx1efjJbnr2FsaF+9BpVqn/GARgznmdvf9ZOZ1ChIr611+gz3osUQsq9Nt8f0m/qi+f9DWW2bbYiSPkfUr3goZwSte4G7cPEjNEmuOfbJgxmxMvTc2R7enbYvP0dN/2u8BDziVDZIvbHbFRCbsoh4Rve8QdQFZpuqhvzwefVsEr0awD49Yx9j+gzI2x0gVGHLX9ocZVfW3Fj2J+BtsslwULOq19bIdo5xi74viq8Iql/PFu1dQA5l7Dd81VCLkNavypro2yAhNuBrBr83QkSfAmzTQ/P/LWIrfZu20OXMAnOGJPOE5zxXxCy0B5T1cmR99uLYrVrWJ+Zbjrlpthh6ieLkePYiQpDCcxGvOW4IIANa+9aZ4TfbXRWBwNG/P/TVBPRxOL+o3QHAspTYN4A3bJoxyF5GW+6BWeVuCFk/3O4V51XaR2IQ+mJ2CrumgZd94Ir2pLN8Whjmlgc5kt5b4O5S5Eh5jdA9echTIPTFxca7eHfZpEkXh4Tv7foUSdo9MXO82nn9Y1gq58OSnCmMsKMsGOfpKAMGgsny0EZW6tzMaUAUe8Z9E1X8zTJlGPeZz+n3EcFOQsnD5ltOXfoh51zXCfZOeQ7SY9bpdlx4TF2vrWageWd5RardkWy/KvfLVao3i7dWZnHlIY3Si+I9AoYrBu4qDPCe5OxQRlckELVQRaXIv7geEyim/PCmQxV/KgyvYPMLzhcA7ld/KMvDZiwc5zr0uO3pi1DcX1QNE6hz1kGdE/4V/pUJeNmbY254eRQtFjgt22aJJsATVk5RLqWtbsUmxVMva+c9JUcZbL6EvqUZBTpbB2Ueq5kyYGA4vJ5lX9xnRSHWo4QjvBed5HXDCpM6Ik/w5SbWWgizm7t9Jp01QH9vzWYof6ePZKXMD7R+AAA';
const sample = (): Uint8Array => {
  const out: number[] = []; let x = 7; const some = (n: number, m: number) => { for (let i = 0; i < n; i++) { x = Math.imul(x, 1103515245) + 12345 >>> 0; out.push(x >>> 16 & m); } }, again = (back: number, n: number) => { for (let i = 0; i < n; i++) out.push(out[out.length - back]); };
  some(300, 255); for (let k = 0; k < 40; k++) { some(3, 63); again(5 + k * 7, 4 + k); some(1, 255); again(5 + k * 7, 1); some(2, 3); again(90, 9); } again(1, 40000); some(60, 255); again(41000, 700); again(3, 300); again(out.length - 20, 900); return Uint8Array.from(out);
};

test('what 7-Zip has packed comes out byte for byte, wherever it lies in memory', () => {
  const z = Uint8Array.from(Buffer.from(PACKED, 'base64')), want = sample(), moved = new Uint8Array(z.length + 9); moved.set(z, 5);
  expect(sizesOf(z)).toEqual({ size: want.length, end: z.length }); expect(Buffer.compare(unlzma(z), want)).toBe(0); expect(Buffer.compare(unlzma(moved.subarray(5)), want)).toBe(0);
});
test('pieces that could not be packed are taken as they are, and rubbish is refused', () => {
  expect([...unlzma(Uint8Array.of(1, 0, 2, 7, 8, 9, 2, 0, 0, 5, 0))]).toEqual([7, 8, 9, 5]); expect(unlzma(Uint8Array.of(0)).length).toBe(0); expect(() => unlzma(Uint8Array.of(9, 1, 1, 1))).toThrow(); expect(() => unlzma(Uint8Array.of(1, 0, 2, 7, 8, 9))).toThrow('LZMA2'); // cut short
});
test('the tables of a pack as the build squeezes them are the same text in the game', async () => {
  const plain = plainOf({ a: readFileSync('assets/plants/plants.json', 'utf8'), b: Uint8Array.of(1, 2), c: 'café' }), z = await lightText(plain);
  expect(z.length * 3).toBeLessThan(plain.length); expect(await unpack({ text: toLetters(z) as Uint8Array<ArrayBuffer>, size: z.length, model: false, plain: true })).toEqual(Uint8Array.from(plain));
});
const path = 'animals/croc.glb';
test('a model as the build packs it is the same model in the game', async () => {
  const raw = readFileSync('assets/' + path), z = await lightModel(path, raw), out = await unpack({ text: toLetters(z) as Uint8Array<ArrayBuffer>, size: z.length, model: true }) as Node[][], nodes = parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer);
  expect(out.map(s => s.length)).toEqual([nodes.length]); if (Bun.which('7z') || Bun.which('xz')) expect(z[0]).toBe(LZMA); const { MeshoptEncoder } = await import('meshoptimizer'); await MeshoptEncoder.ready;
  expect(out[0]).toEqual(unpackNodes(packNodes(nodes, i => MeshoptEncoder.reorderMesh(i, true, true), 2.5e-4, 9, 255)));
}, 30_000);
