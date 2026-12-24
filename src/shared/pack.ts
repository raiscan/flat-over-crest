/** Any tree of plain values and typed arrays, as one buffer: a JSON skeleton followed by the raw arrays. Used to keep generated stages on disk while developing. */
const KINDS = { Float32Array, Uint8Array, Int32Array, Uint16Array, Uint32Array, Int16Array, Int8Array, Float64Array } as const;
type Kind = keyof typeof KINDS;

export function packTree(value: unknown): Uint8Array<ArrayBuffer> {
  const arrays: ArrayBufferView[] = []; let at = 0;
  const walk = (v: unknown): unknown => {
    if (ArrayBuffer.isView(v)) { const a = v as Float32Array, o = { $: a.constructor.name, at, n: a.length }; arrays.push(a); at += Math.ceil(a.byteLength / 8) * 8; return o; }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const head = new TextEncoder().encode(JSON.stringify(walk(value))), start = Math.ceil((8 + head.length) / 8) * 8, out = new Uint8Array(start + at);
  new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 8); let p = start;
  for (const a of arrays) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), p); p += Math.ceil(a.byteLength / 8) * 8; }
  return out;
}
export function unpackTree<T>(buffer: ArrayBuffer): T {
  const n = new DataView(buffer).getUint32(0, true), start = Math.ceil((8 + n) / 8) * 8;
  const walk = (v: any): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return typeof v.$ === 'string' ? new (KINDS[v.$ as Kind] as any)(buffer, start + v.at, v.n) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, n)))) as T;
}
