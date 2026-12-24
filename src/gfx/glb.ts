import { base64ToBytes, fetchBytes, fetchJSON } from '../shared/files.ts';
import { unpackNodes } from './geo.ts';
import { ATTR, type Device, type Mesh } from './gl.ts';

export interface Part { material: string; position: Float32Array; normal: Float32Array; uv: Float32Array | null; color: Uint8Array | null; index: Uint32Array }
export interface Node { name: string; translation: [number, number, number]; rotation: [number, number, number, number]; parent: number; parts: Part[] }

interface GltfDoc {
  nodes: { name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number }[] }[];
  materials?: { name: string }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
}
const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** Reads the plain subset of GLB that our own Blender scripts write. */
export function parseGLB(buffer: ArrayBuffer): Node[] {
  const view = new DataView(buffer), n = view.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, n))) as GltfDoc, start = 20 + n + 8;
  const read = (i: number, kind: 'float' | 'uint' | 'byte'): Float32Array | Uint32Array | Uint8Array => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], c = SIZE[a.type], at = start + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), T = a.componentType, bytes = T === 5126 || T === 5125 ? 4 : T === 5123 || T === 5122 ? 2 : 1, stride = v.byteStride ?? c * bytes;
    const out = kind === 'float' ? new Float32Array(a.count * c) : kind === 'uint' ? new Uint32Array(a.count * c) : new Uint8Array(a.count * c);
    const scale = kind === 'float' && T !== 5126 ? (T === 5123 ? 1 / 65535 : T === 5121 ? 1 / 255 : T === 5122 ? 1 / 32767 : 1 / 127) : kind === 'byte' ? (T === 5123 ? 255 / 65535 : T === 5126 ? 255 : 1) : 1;
    for (let k = 0; k < a.count; k++) for (let j = 0; j < c; j++) {
      const o = at + k * stride + j * bytes, x = T === 5126 ? view.getFloat32(o, true) : T === 5125 ? view.getUint32(o, true) : T === 5123 ? view.getUint16(o, true) : T === 5122 ? view.getInt16(o, true) : T === 5121 ? view.getUint8(o) : view.getInt8(o);
      out[k * c + j] = kind === 'byte' ? Math.min(255, Math.max(0, Math.round(x * scale))) : x * scale;
    }
    return out;
  };
  const parent = new Array<number>(doc.nodes.length).fill(-1); doc.nodes.forEach((q, i) => q.children?.forEach(c => { parent[c] = i; }));
  return doc.nodes.map((q, i) => ({
    name: q.name ?? '', translation: (q.translation ?? [0, 0, 0]) as [number, number, number], rotation: (q.rotation ?? [0, 0, 0, 1]) as [number, number, number, number], parent: parent[i],
    parts: q.mesh === undefined ? [] : doc.meshes[q.mesh].primitives.map(p => {
      const position = read(p.attributes.POSITION, 'float') as Float32Array, count = position.length / 3;
      return {
        material: doc.materials?.[p.material ?? -1]?.name ?? '', position, normal: p.attributes.NORMAL === undefined ? new Float32Array(count * 3) : read(p.attributes.NORMAL, 'float') as Float32Array,
        uv: p.attributes.TEXCOORD_0 === undefined ? null : read(p.attributes.TEXCOORD_0, 'float') as Float32Array, color: p.attributes.COLOR_0 === undefined ? null : read(p.attributes.COLOR_0, 'byte') as Uint8Array,
        index: p.indices === undefined ? Uint32Array.from({ length: count }, (_, k) => k) : read(p.indices, 'uint') as Uint32Array,
      };
    }),
  }));
}

const packs = new Map<string, Promise<Record<string, string>>>();
function openPack(pack: string): Promise<Record<string, string>> {
  let all = packs.get(pack); if (!all) { packs.set(pack, all = fetchJSON<Record<string, string>>(pack)); all.catch(() => packs.delete(pack)); }
  return all;
}
/** ahead of time: the pack it is in stays in memory */
export async function fetchGLB(path: string): Promise<void> { const pack = globalThis.__PACKS__?.[path]; if (pack) await openPack(pack); }
/** `.glb` while developing; finished builds keep whole groups of models in one text file (see geo.ts), listed in __PACKS__ */
export async function loadGLB(path: string): Promise<Node[]> {
  const pack = globalThis.__PACKS__?.[path]; if (!pack) return parseGLB(await fetchBytes(path));
  const squeezed = base64ToBytes((await openPack(pack))[path]); return unpackNodes(new Uint8Array(await new Response(new Blob([squeezed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
}

/** position f32x3, normal s8x4, uv f32x2, colour u8x4 [, part u8x4] */
export function uploadPart(g: Device, p: Part, extra?: Uint8Array): Mesh {
  const n = p.position.length / 3, stride = extra ? 32 : 28, bytes = new ArrayBuffer(n * stride), v = new DataView(bytes);
  const s8 = (x: number) => Math.max(-127, Math.min(127, Math.round(x * 127)));
  for (let i = 0, o = 0; i < n; i++, o += stride) {
    for (let k = 0; k < 3; k++) { v.setFloat32(o + k * 4, p.position[i * 3 + k], true); v.setInt8(o + 12 + k, s8(p.normal[i * 3 + k])); }
    if (p.uv) { v.setFloat32(o + 16, p.uv[i * 2], true); v.setFloat32(o + 20, p.uv[i * 2 + 1], true); }
    for (let k = 0; k < 4; k++) v.setUint8(o + 24 + k, p.color ? p.color[i * 4 + k] : 255);
    if (extra) for (let k = 0; k < 4; k++) v.setUint8(o + 28 + k, extra[i * 4 + k]);
  }
  const a = [
    { name: 'position', loc: ATTR.position, size: 3, type: 'f32' as const, offset: 0 }, { name: 'normal', loc: ATTR.normal, size: 3, type: 's8n' as const, offset: 12 },
    { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32' as const, offset: 16 }, { name: 'color', loc: ATTR.color, size: 4, type: 'u8n' as const, offset: 24 }];
  return g.mesh({ data: [{ bytes: new Uint8Array(bytes), stride, attributes: extra ? [...a, { name: 'extra', loc: ATTR.extra, size: 4, type: 'u8' as const, offset: 28 }] : a }], index: n < 65536 ? new Uint16Array(p.index) : p.index });
}
export function mergeParts(list: Part[]): Part {
  const n = list.reduce((a, p) => a + p.position.length / 3, 0), m = list.reduce((a, p) => a + p.index.length, 0);
  const out: Part = { material: list[0].material, position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), color: new Uint8Array(n * 4).fill(255), index: new Uint32Array(m) };
  let v = 0, i = 0;
  for (const p of list) { const c = p.position.length / 3; out.position.set(p.position, v * 3); out.normal.set(p.normal, v * 3); if (p.uv) out.uv!.set(p.uv, v * 2); if (p.color) out.color!.set(p.color, v * 4); for (let k = 0; k < p.index.length; k++) out.index[i + k] = p.index[k] + v; v += c; i += p.index.length; }
  return out;
}
