import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';
import { packNodes, unpackNodes } from '../../src/gfx/geo.ts';
import { parseGLB, type Node, type Part } from '../../src/gfx/glb.ts';
import { levels, unpackShapes } from '../../src/gfx/levels.ts';
import { budget, choose, outward, through } from '../../tools/levels.ts';

await MeshoptEncoder.ready;
const some = (seed: number) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
/** a hilly sheet of n x n squares, with everything a corner can have */
function sheet(n: number, material = 'paint', rich = true): Part {
  const w = n + 1, r = some(n), position = new Float32Array(w * w * 3), normal = new Float32Array(w * w * 3), index: number[] = [];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { position.set([x / n, Math.sin(x * 0.3) * 0.05, y / n], (y * w + x) * 3); normal.set([0, 1, 0], (y * w + x) * 3); if (x < n && y < n) { const a = y * w + x; index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
  return { material, position, normal, uv: rich ? Float32Array.from({ length: w * w * 2 }, (_, i) => i % 2 ? Math.floor(i / 2 / w) / n : (i / 2 % w) / n) : null, color: rich ? Uint8Array.from({ length: w * w * 4 }, () => r() * 255) : null, index: Uint32Array.from(index) };
}
const node = (name: string, ...parts: Part[]): Node => ({ name, translation: [1, 2, 3], rotation: [0, 0, 0, 1], parent: -1, parts });
/** some of the triangles of a part, some of them turned to begin at another corner */
const pick = (p: Part, share: number, r: () => number) => Uint32Array.from(Array.from({ length: p.index.length / 3 }, (_, t) => t).filter(() => r() < share).flatMap(t => { const k = Math.floor(r() * 3); return [0, 1, 2].map(c => p.index[t * 3 + (c + k) % 3]); }));

describe('smaller shapes in the words of the full one', () => {
  test('whatever is picked comes out as it went in, one level after the other, and the full shape as it was', () => {
    for (const share of [0.02, 0.4, 1]) {
      const r = some(9), full = unpackNodes(packNodes([node('door', sheet(23), sheet(4, 'trim', false)), node('glass', sheet(9, 'glass'))])), l = levels();
      const one = l.add(full, full.flatMap(n => n.parts.map(p => pick(p, share, r)))), two = l.add(one, one.flatMap(n => n.parts.map(p => pick(p, share, r)))), back = unpackShapes(l.behind(packNodes([node('door', sheet(23), sheet(4, 'trim', false)), node('glass', sheet(9, 'glass'))])));
      expect(back).toEqual([full, one, two]); expect(back[1][0].translation).toEqual([1, 2, 3]);
    }
  });
  test('a corner keeps everything it had, and one that no triangle needs is gone', () => {
    const p = sheet(3), full = unpackNodes(packNodes([node('door', p)])), q = full[0].parts[0], l = levels(), [{ parts: [small] }] = l.add(full, [q.index.slice(0, 6)]), used = [...new Set(q.index.subarray(0, 6))].sort((a, b) => a - b);
    expect(small.position.length / 3).toBe(used.length); used.forEach((v, i) => { expect(small.position.subarray(i * 3, i * 3 + 3)).toEqual(q.position.subarray(v * 3, v * 3 + 3)); expect(small.uv!.subarray(i * 2, i * 2 + 2)).toEqual(q.uv!.subarray(v * 2, v * 2 + 2)); expect(small.color!.subarray(i * 4, i * 4 + 4)).toEqual(q.color!.subarray(v * 4, v * 4 + 4)); });
  });
  test('one that came damaged is refused, not read for ever', () => {
    const door = () => packNodes([node('door', sheet(9))]), full = unpackNodes(door()), l = levels(); l.add(full, [full[0].parts[0].index.slice(0, 60)]); const whole = l.behind(door()), head = 8 + new DataView(whole.buffer).getUint32(4, true);
    expect(unpackShapes(whole).length).toBe(2); for (const short of [head + 20, whole.length - 1]) expect(() => unpackShapes(whole.slice(0, short))).toThrow('damaged'); expect(() => unpackNodes(door().slice(0, -1))).toThrow('damaged');
    for (let k = 0; k < 4; k++) { const wrong = whole.slice(); new DataView(wrong.buffer).setUint32(head + k * 4, 4e9, true); expect(() => unpackShapes(wrong)).toThrow('damaged'); }
  });
  test('a part may stay away, a whole node too, and it keeps its place so that nobody loses his parent', () => {
    const full = unpackNodes(packNodes([node('body', sheet(5), sheet(5, 'trim')), { ...node('wheel', sheet(5, 'tyre')), parent: 0 }])), l = levels(), one = l.add(full, [new Uint32Array(0), full[0].parts[1].index, new Uint32Array(0)]), two = l.add(one, [one[0].parts[0].index.slice(0, 3)]);
    const back = unpackShapes(l.behind(packNodes([node('body', sheet(5), sheet(5, 'trim')), { ...node('wheel', sheet(5, 'tyre')), parent: 0 }]))); expect(back).toEqual([full, one, two]); expect(back[1].map(n => [n.name, n.parent, n.parts.map(p => p.material)])).toEqual([['body', -1, ['trim']], ['wheel', 0, []]]);
  });
  test('the same two lists fit a plain car and a reflected one, down to the corner numbers', () => {
    const a = sheet(16), b = sheet(16); b.position.forEach((x, i) => { if (i % 3 === 0) b.position[i] = -x; });
    const nodes = [node('body', a, b)], pack = (paired: boolean) => packNodes(nodes, i => MeshoptEncoder.reorderMesh(i, true, true), 1e-4, 11, 95, paired);
    const plain = pack(false), paired = pack(true), full = unpackNodes(plain), lists = levels(), r = some(7);
    const next = (from: Node[]) => lists.add(from, from.flatMap(n => n.parts.map(p => pick(p, 0.35, r))));
    const middle = next(full), far = next(middle);
    expect(paired.length).toBeLessThan(plain.length);
    expect(unpackShapes(lists.behind(paired))).toEqual([full, middle, far]);
    expect(unpackShapes(lists.behind(plain))).toEqual([full, middle, far]);
  });
  test('a shape without smaller ones is still a shape', () => { const n = [node('stone', sheet(6))]; expect(unpackShapes(packNodes(n))).toEqual([unpackNodes(packNodes(n))]); });
});

const read = (f: string) => { const b = readFileSync(`assets/car/${f}.glb`); return parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); }, plain = (s: string) => s.replace(/\.\d{3}$/, '');
/** a metre on a 4K screen from where the smaller shapes come in */
const FINE = [135, 45], many = (nodes: Node[]) => nodes.reduce((a, n) => a + n.parts.reduce((b, p) => b + p.index.length / 3, 0), 0);
// the Baram has a strip with its name across the windscreen, and half a millimetre behind it a dark back
for (const id of ['tarn', 'errand', 'baram']) test(`${id}: no part loses more than it may, nothing shows that the full shape hides, and no holes`, () => {
  const packed = packNodes(read(id + '/car'), i => MeshoptEncoder.reorderMesh(i, true, true), 1e-4, 11, 95), full = unpackNodes(packed), may = [budget(read(id + '/car_lod1')), budget(read(id + '/car_lod2'))], { shapes, behind } = choose(full, may), t0 = performance.now(), back = unpackShapes(behind(packed)), ms = performance.now() - t0;
  expect(back).toEqual([full, ...shapes]); expect(ms).toBeLessThan(400); expect(behind(packed).length - packed.length).toBeLessThan(packed.length * 0.12);
  shapes.forEach((nodes, k) => {
    expect(many(nodes)).toBeLessThan(many(full) * [0.5, 0.25][k]);
    nodes.forEach((n, i) => {
      const may1 = (p: Part) => may[k].get(plain(n.name) + (p.material.startsWith('lamp_') ? ' ' + p.material : '')) ?? 0, most = [...may[k]].reduce((a, [who, m]) => who.split(' ')[0] === plain(n.name) ? a + m : a, 0); if (most) expect(many([n])).toBeGreaterThan(most * 0.5);
      expect(`${k + 1} ${n.name} ${through(full[i].parts.filter(may1), n.parts, FINE[k]).length}`).toBe(`${k + 1} ${n.name} 0`);
    });
  });
}, 20000);
test('a dark lining just under the paint does not come through, however few triangles a part may have', () => {
  /** a round fairing out of n x n squares, r metres wide */
  const cap = (n: number, r: number, material: string): Part => { const p = sheet(n, material, false); for (let i = 0; i < p.position.length; i += 3) { const a = p.position[i] * 2 - 1, b = p.position[i + 2] * 2 - 1, l = Math.hypot(a, b, 1); p.normal.set([a / l, 1 / l, b / l], i); p.position.set([a / l * r, r / l, b / l * r], i); } return p; };
  const pack = (paint: number) => unpackNodes(packNodes([node('fairing', cap(paint, 0.3, 'paint'), cap(40, 0.297, 'trim')), node('hinge')], i => MeshoptEncoder.reorderMesh(i, true, true), 1e-4, 11, 95)), full = pack(40), coarse = pack(5), few = new Map([['fairing', 40]]);
  expect(through(full[0].parts, full[0].parts, 135)).toEqual([]); for (const fine of FINE) expect(through(full[0].parts, coarse[0].parts, fine).length).toBeGreaterThan(9);
  choose(full, [few, few]).shapes.forEach((nodes, k) => { expect(through(full[0].parts, nodes[0].parts, FINE[k])).toEqual([]); expect(many(nodes)).toBeLessThan(many(full) * 0.8); });
});
/** where a tyre begins and where it ends on 180 rays from its axle, seen from the side */
function rings(p: Part): number[][] {
  const N = 180, inner = Array<number>(N).fill(9), outer = Array<number>(N).fill(0), at = (i: number) => [p.position[p.index[i] * 3 + 1], p.position[p.index[i] * 3 + 2]];
  for (let i = 0; i < p.index.length; i++) {
    const [ay, az] = at(i), [by, bz] = at(i % 3 === 2 ? i - 2 : i + 1), from = Math.atan2(ay, az) / 2 / Math.PI * N; let turn = Math.atan2(by, bz) / 2 / Math.PI * N - from; turn -= Math.round(turn / N) * N;
    for (let k = Math.ceil(Math.min(from, from + turn)); k <= Math.max(from, from + turn); k++) { const a = k / N * 2 * Math.PI, flat = Math.sin(a) * (bz - az) - Math.cos(a) * (by - ay), r = (ay * bz - az * by) / flat, m = (k + N) % N; if (Math.abs(flat) > 1e-9) { inner[m] = Math.min(inner[m], r); outer[m] = Math.max(outer[m], r); } }
  }
  return [inner, outer];
}
test('no tyre gets corners, inside or outside, whatever blocks it has: from where a shape comes in, 16 m and 48 m, it is off by less than a point of a 4K screen', () => {
  const corners: string[] = []; for (const id of ['puddle', 'billycan', 'sidekick', 'royal', 'tentpeg']) {
    const wheels = (f: string) => read(`${id}/${f}`).filter(n => n.name.startsWith('wheel_')).map(n => ({ ...n, parent: -1 })), full = unpackNodes(packNodes(wheels('car'), i => MeshoptEncoder.reorderMesh(i, true, true), 1e-4, 11, 95)), tyre = (n: Node) => rings(n.parts.find(p => p.material === 'tyre')!);
    choose(full, ['car_lod1', 'car_lod2'].map(f => budget(wheels(f)))).shapes.forEach((nodes, k) => nodes.forEach((n, w) => { if (!full[w].parts.some(p => p.material === 'tyre')) return; const was = tyre(full[w]), off = Math.max(...tyre(n).flatMap((ring, i) => ring.map((r, j) => Math.abs(r - was[i][j])))); if (off > [0.0085, 0.0256][k]) corners.push(`${id} ${k + 1} ${n.name} ${(off * 1e3).toFixed(0)} mm`); }));
  }
  expect(corners).toEqual([]);
});
test('a new triangle that turns its back to the outside is turned round, one the full shape has like that is not', () => {
  const p = sheet(4), [a, b, c] = [0, 10, 2], up = (i: ArrayLike<number>) => { const at = (k: number, j: number) => p.position[i[k] * 3 + j]; return Math.sign((at(1, 2) - at(0, 2)) * (at(2, 0) - at(0, 0)) - (at(1, 0) - at(0, 0)) * (at(2, 2) - at(0, 2))); };
  expect(up([a, b, c])).toBe(1); expect([...outward(p, Uint32Array.of(a, b, c))]).toEqual([a, b, c]); const turned = outward(p, Uint32Array.of(a, c, b)); expect(up(turned)).toBe(1); expect([...turned].sort((x, y) => x - y)).toEqual([a, c, b]);
  expect([...outward({ ...p, index: Uint32Array.of(c, b, a) }, Uint32Array.of(b, a, c))]).toEqual([b, a, c]);
});
test('a lamp never goes out, however far away its car is', () => {
  const was = [1, 2].map(k => read(`vesper/car_lod${k}`)), { shapes } = choose(unpackNodes(packNodes(read('vesper/car'), i => MeshoptEncoder.reorderMesh(i, true, true))), was.map(budget)), lamps = (nodes: Node[]) => { const m: Record<string, number> = {}; for (const n of nodes) for (const p of n.parts) if (p.material.startsWith('lamp_')) m[p.material] = (m[p.material] ?? 0) + p.index.length / 3; return m; };
  was.forEach((nodes, k) => { const now = lamps(shapes[k]); for (const [lamp, n] of Object.entries(lamps(nodes))) expect(`${k + 1} ${lamp} ${now[lamp] >= n / 3}`).toBe(`${k + 1} ${lamp} true`); });
}, 20000);
test('all spokes are there from afar, or a hub floats in an empty wheel; and the fire of the Kettle still glows', () => {
  for (const id of ['puddle', 'mousetrap', 'longweekend', 'kettle']) {
    const full = unpackNodes(packNodes(read(id + '/car'), i => MeshoptEncoder.reorderMesh(i, true, true), 1e-4, 11, 95)), { shapes } = choose(full, ['car_lod1', 'car_lod2'].map(f => budget(read(`${id}/${f}`))));
    const has = (nodes: Node[], name: string, material: string) => many(nodes.filter(n => n.name === name).map(n => ({ ...n, parts: n.parts.filter(p => p.material === material) })));
    for (const nodes of shapes) { for (const wheel of ['wheel_FR', 'wheel_RR']) expect(has(nodes, wheel, 'metal_bright'), id).toBe(has(full, wheel, 'metal_bright')); if (id === 'kettle') expect(has(nodes, 'body', 'ember')).toBeGreaterThan(0); }
  }
}, 20000);
