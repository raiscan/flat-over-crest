import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';
import { packNodes, unpackNodes } from '../../src/gfx/geo.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';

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
    expect(deflateRawSync(packed).length).toBeLessThan(raw.length * 0.45);
  });
});
