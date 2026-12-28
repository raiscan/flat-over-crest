import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';
import { packNodes, unpackNodes } from '../../src/gfx/geo.ts';
import { unlzma } from '../../src/shared/lzma.ts';
import { LZMA, memory, unpack } from '../../src/shared/unpack.ts';
import { toLetters } from '../../src/shared/letters.ts';
import { lightModel } from '../../tools/lighter.ts';
import { parseGLB, type Node, type Part } from '../../src/gfx/glb.ts';

await MeshoptEncoder.ready;
const reorder = (i: Uint32Array) => MeshoptEncoder.reorderMesh(i, true, true);
/** every triangle by its corners, whatever the order of vertices and triangles: compares what is drawn */
function corners(p: Node['parts'][number], digits: number) {
  const list: string[] = [], at = (i: number) => [...p.position.subarray(i * 3, i * 3 + 3)].map(v => (Math.round(v * 10 ** digits) / 10 ** digits + 0).toFixed(digits)).join();
  for (let i = 0; i < p.index.length; i += 3) { const t = [at(p.index[i]), at(p.index[i + 1]), at(p.index[i + 2])], k = t.indexOf([...t].sort()[0]); list.push([t[k], t[(k + 1) % 3], t[(k + 2) % 3]].join(' ')); } return list.sort();
}
describe('packed models', () => {
  test('a small shape survives: positions, normals, uv, colours, which way round', () => {
    const n: Node = { name: 'thing', translation: [1, 2, 3], rotation: [0, 0, 0, 1], parent: -1, parts: [{ material: 'paint', position: Float32Array.of(0, 0, 0, 4, 0, 0, 4, 1.5, 0, 0, 1.5, -2), normal: Float32Array.of(0, 1, 0, 0, -1, 0, 0.6, 0, -0.8, -0.36, 0.48, 0.8), uv: Float32Array.of(0, 0, 3, 0, 3, 1, 0, 1), color: Uint8Array.of(0, 255, 3, 4, 200, 1, 2, 3, 9, 9, 9, 9, 255, 0, 128, 7), index: Uint32Array.of(2, 1, 0, 0, 3, 2) }] };
    const [m] = unpackNodes(packNodes([n], reorder)), a = n.parts[0], b = m.parts[0]; expect(m.name).toBe('thing'); expect(m.translation).toEqual([1, 2, 3]); expect(corners(b, 3)).toEqual(corners(a, 3));
    for (let i = 0; i < b.position.length / 3; i++) { // find the same vertex again and compare the rest
      const k = [0, 1, 2, 3].find(k => [0, 1, 2].every(c => Math.abs(a.position[k * 3 + c] - b.position[i * 3 + c]) < 1e-3))!; expect(k).toBeDefined();
      for (let c = 0; c < 3; c++) expect(b.normal[i * 3 + c]).toBeCloseTo(a.normal[k * 3 + c], 3); for (let c = 0; c < 2; c++) expect(b.uv![i * 2 + c]).toBeCloseTo(a.uv![k * 2 + c], 3); for (let c = 0; c < 4; c++) expect(b.color![i * 4 + c]).toBe(a.color![k * 4 + c]);
    }
  });
  for (const f of ['car/vesper/car_lod2.glb', 'rocks/' + (existsSync('assets/rocks/rocks.json') ? Object.values(JSON.parse(readFileSync('assets/rocks/rocks.json', 'utf8')) as Record<string, { file?: string }>).find(r => r.file)?.file : '')]) if (existsSync('assets/' + f)) test(`${f}: smaller, and nothing moved by more than a tenth of a millimetre per metre`, () => {
    const raw = readFileSync('assets/' + f), nodes = parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer), packed = packNodes(nodes, reorder), back = unpackNodes(packed); expect(back.length).toBe(nodes.length);
    nodes.forEach((n, i) => { const full = n.parts.filter(p => p.index.length); expect(back[i].parts.map(p => p.index.length)).toEqual(full.map(p => p.index.length)); full.forEach((p, k) => { const box = (q: Float32Array) => [0, 1, 2].flatMap(c => { let lo = 1e9, hi = -1e9; for (const j of p.position === q ? p.index : back[i].parts[k].index) { lo = Math.min(lo, q[j * 3 + c]); hi = Math.max(hi, q[j * 3 + c]); } return [lo, hi]; }), a = box(p.position), b = box(back[i].parts[k].position); a.forEach((v, j) => expect(Math.abs(v - b[j])).toBeLessThan(1e-3)); }); });
    expect(deflateRawSync(packed).length).toBeLessThan(raw.length * 0.3);
  });
  test('a mirror keeps each side’s colour and picture, even across parts with different origins', () => {
    const side = (sign: number): Node => ({ name: sign > 0 ? 'left' : 'right', translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1, parts: [{
      material: 'paint', position: Float32Array.of(7 * sign, 0, 0, 7.25 * sign, 1, 0, 8 * sign, 0, 1),
      normal: Float32Array.of(sign, 0, 0, 0.6 * sign, 0, -0.8, 0, 0, 1), index: Uint32Array.of(0, 1, 2),
      uv: Float32Array.of(0, 0, sign, 0, 0, sign), color: Uint8Array.from({ length: 12 }, (_, i) => 96 + i * sign),
    }] });
    const left = side(1), right = side(-1), nodes = [left, right], pack = (paired: boolean) => packNodes(nodes, reorder, 1e-4, 11, 95, paired);
    const check = (positions: number, directions: number) => {
      const data = pack(true), end = 4 + new DataView(data.buffer).getUint32(0, true);
      expect(JSON.parse(new TextDecoder().decode(data.subarray(4, end))).own).toEqual([positions, directions]);
      expect(unpackNodes(data)).toEqual(unpackNodes(pack(false)));
      expect(data).toEqual(pack(true));
    };
    check(3, 3);
    right.parts[0].position[0] -= 1e-4; // one corner breaks the mirror by a single step
    right.parts[0].normal[3] = 0; // another shares its place but faces a different way
    check(4, 5);
    expect(packNodes([left], reorder, 1e-4, 11, 95, true)).toEqual(packNodes([left], reorder, 1e-4, 11, 95));
  });
  test('a seam can keep two directions at one place, and borrow either of them further along', () => {
    const repeats = [1, -1, 1, -1].map(x => ({
      material: 'glass', position: Float32Array.of(1, 0, 0, 1, 1, 0, 1, 1, 1), index: Uint32Array.of(0, 1, 2),
      normal: Float32Array.of(x, 0, 0, x, 0, 0, x, 0, 0), uv: null, color: null,
    }));
    const door: Node = { name: 'door', translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1, parts: repeats };
    const packed = packNodes([door], reorder, 1e-4, 11, 95, true);
    expect(unpackNodes(packed)).toEqual(unpackNodes(packNodes([door], reorder, 1e-4, 11, 95)));
  });
  test('the wall and the agave keep all three shapes, including the leaves and their picture coordinates', async () => {
    for (const file of ['rocks/wall_b.glb', 'plants/agave.glb']) {
      const raw = readFileSync('assets/' + file), nodes = parseGLB(Uint8Array.from(raw).buffer);
      const plain = unpackNodes(packNodes(nodes, reorder, 5e-4, 9, 255)), packed = await lightModel(file, raw);
      const models = await unpack({ text: Uint8Array.from(toLetters(packed)), size: packed.length, model: true });
      if (file.startsWith('rocks/')) {
        const chosen = packed[0] === LZMA ? unlzma(packed.subarray(1)) : inflateRawSync(packed);
        expect(Uint8Array.from(chosen)).toEqual(packNodes(nodes, reorder, 5e-4, 9, 255, true));
      }
      expect(plain.map(n => n.name)).toEqual(['lod0', 'lod1', 'lod2']);
      expect(models).toEqual([plain]);
    }
  });
  function encode(part: Partial<Part> & Pick<Part, 'position' | 'normal' | 'index'>) {
    const node: Node = { name: 'test', translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1, parts: [{ material: 'test', color: null, uv: null, ...part }] };
    const data = packNodes([node], undefined, 1, 11), size = new DataView(data.buffer).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size)));
    return { head, out: unpackNodes(data)[0].parts[0] };
  }
  test('the first triangle and the next corners read from opposite ends, including a flat picture that extends past the edge', () => {
    const position = Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0, 3, 3, 0, 1, 3, 0), uv = Float32Array.of(0, 0, 1, 0, 0, 1, 3, 3, 1, 3);
    const color = Uint8Array.of(255, 1, 2, 3, 30, 0, 2, 3, 60, 0, 2, 3, 0, 255, 2, 3, 38, 252, 4, 8);
    const { head, out } = encode({ position, uv, color, normal: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1), index: Uint32Array.of(0, 1, 2, 2, 1, 3, 2, 3, 4) });
    expect(head.parts[0].uv[3]).toBe(1);
    expect(out.position).toEqual(position); expect(out.uv).toEqual(uv); expect(out.color).toEqual(color);
  });
  test('three right angles count equally at the corner, though their triangles have different areas', () => {
    const position = Float32Array.of(0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 3);
    const normal = Float32Array.of(1, 1, 1, 0, Math.atan(3), Math.atan(2), Math.atan(1.5), 0, Math.atan(.5), Math.atan(2 / 3), Math.atan(1 / 3), 0);
    const { head, out } = encode({ position, normal, index: Uint32Array.of(0, 1, 2, 0, 2, 3, 0, 3, 1) });
    expect(head.parts[0].g).toBe(2);
    for (const x of out.normal.slice(0, 3)) expect(x).toBeCloseTo(1 / Math.sqrt(3), 2);
  });
  test('a direction can follow the ends of the edge even where the triangles face another way', () => {
    const position = Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0), normal = Float32Array.of(1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0);
    const { head, out } = encode({ position, normal, index: Uint32Array.of(0, 1, 2, 2, 1, 3) });
    expect(head.parts[0].g).toBe(3);
    expect(out.normal.slice(9)).toEqual(normal.slice(9)); expect(out.normal[6]).toBeCloseTo(1 / Math.sqrt(2), 2);
  });
  test('a turned rim keeps every step, including one dent', () => {
    const position = [0, 0, 0], index: number[] = [], normal = [1, 0, 0];
    for (let v = 1; v <= 48; v++) {
      const a = v * Math.PI / 24;
      position.push(0, Math.round(1000 * Math.cos(a)) + Number(v === 17), Math.round(1000 * Math.sin(a)) || 0);
      normal.push(1, 0, 0); index.push(0, v, v === 48 ? 1 : v + 1);
    }
    const { head, out } = encode({ position: Float32Array.from(position), normal: Float32Array.from(normal), index: Uint32Array.from(index) });
    expect(head.turns).toBeGreaterThan(0);
    expect(out.position).toEqual(Float32Array.from(position)); expect(out.index).toEqual(Uint32Array.from(index));
  });
  test('fewer shades: black, white and what lies between stay as the eye sees them, the dark ones too, and exact ones stay exact', () => {
    const color = Uint8Array.from({ length: 3 * 4 }, (_, i) => [0, 255, 1, 20, 128, 254, 22, 0, 255, 77, 200, 255][i]), n: Node = { name: 'n', translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1, parts: [{ material: 'a', position: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0), normal: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1), uv: null, color, index: Uint32Array.of(0, 1, 2) }] };
    expect(unpackNodes(packNodes([n], reorder))[0].parts[0].color).toEqual(color); const few = unpackNodes(packNodes([n], undefined, 1e-4, 12, 95))[0].parts[0].color!; few.forEach((x, i) => expect(Math.abs(x - color[i])).toBeLessThanOrEqual(3)); expect([few[0], few[1], few[8]]).toEqual([0, 255, 255]);
    // the print of a dial is multiplied by two or three of 255: rounded to nothing, half of it was black
    const eye = (x: number) => 255 * (x / 255) ** (1 / 2.2); for (let c = 0; c < 256; c += 12) { n.parts[0].color = Uint8Array.from({ length: 12 }, (_, i) => Math.min(255, c + i)); unpackNodes(packNodes([n], undefined, 1e-4, 12, 95))[0].parts[0].color!.forEach((x, i) => expect(Math.abs(eye(x) - eye(Math.min(255, c + i)))).toBeLessThan(2.5)); }
  });
  test('as text, squeezed, it comes out of the helper the same, and no memory changes hands twice', async () => {
    const box: Node = { name: 'b', translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1, parts: [{ material: 'a', position: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0), normal: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1), uv: null, color: null, index: Uint32Array.of(0, 1, 2) }] }, small = deflateRawSync(packNodes([box, box], reorder));
    const out = await unpack({ text: toLetters(small) as Uint8Array<ArrayBuffer>, size: small.length, model: true }) as Node[][], mem = memory(out); expect(out).toEqual([unpackNodes(packNodes([box, box], reorder))]); expect(new Set(mem).size).toBe(mem.length); expect(mem.length).toBe(6);
  });
});
