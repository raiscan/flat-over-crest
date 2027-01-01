/**
 * A graphics card, a line and a picture decoder that only keep count, so that the real World, cars and stage can be loaded, broken off and
 * loaded again without a browser. The real `Device` runs on top; `card.alive()` tells what nobody has given back.
 */
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '../../assets'), g = globalThis as any;

interface Thing { kind: string; size: string; bytes: number; gone: boolean }
class Card {
  things = new Set<Thing>(); /** something was used after it had been given back */ wrong: string[] = [];
  /** what is on the card, as a sorted list to compare */
  alive(...kinds: string[]): string[] { return [...this.things].filter(t => !kinds.length || kinds.includes(t.kind)).map(t => `${t.kind} ${t.size}`).sort(); }
  megabytes(): number { let n = 0; for (const t of this.things) n += t.bytes; return n / 1e6; }
}
export const card = new Card();
const KINDS = ['Texture', 'Buffer', 'VertexArray', 'Framebuffer'];

function fakeGL(canvas: unknown): unknown {
  const numbers = new Map<string, number>(), names = new Map<number, string>(), bound = new Map<number, Thing | null>(); let next = 100000;
  const number = (name: string) => { let n = numbers.get(name); if (n === undefined) { numbers.set(name, n = next += 64); names.set(n, name); } return n; };
  const store = (target: number, levels: number, format: number, w: number, h: number, d = 1) => {
    const t = bound.get(target)!, f = names.get(format)!, part = /32F?$/.test(f) || /32F/.test(f) ? 4 : /16F/.test(f) ? 2 : 1, parts = /^RGBA|^SRGB8_A/.test(f) ? 4 : /^RG(8|16|32)/.test(f) ? 2 : /^(R8|R16F|R32F)/.test(f) ? 1 : 4 / part;
    t.size = `${w}x${h}${d > 1 ? 'x' + d : ''} ${f}`; t.bytes = w * h * d * part * parts * (levels > 1 ? 4 / 3 : 1);
  };
  const say = (what: string) => { card.wrong.push(what + ' ' + (new Error().stack ?? '').split('\n').filter(l => l.includes('/src/')).slice(0, 4).map(l => l.replace(/.*\/src\//, '').replace(')', '')).join(' < ')); };
  const fns: Record<string, unknown> = {
    canvas, getExtension: (n: string) => n === 'EXT_color_buffer_float' ? {} : null, getParameter: () => 16, isContextLost: () => false, checkFramebufferStatus: () => number('FRAMEBUFFER_COMPLETE'),
    getProgramParameter: (_: unknown, k: number) => k === number('ACTIVE_UNIFORMS') ? 0 : true, getShaderParameter: () => true, getUniformBlockIndex: () => 0, getError: () => 0, fenceSync: () => ({}), clientWaitSync: () => number('ALREADY_SIGNALED'), getSyncParameter: () => number('SIGNALED'),
    bindTexture: (target: number, t: Thing | null) => { if (t?.gone) say(`bound a texture that is gone (${t.size})`); bound.set(target, t); },
    framebufferTexture2D: (_: number, _p: number, _t: number, t: Thing | null) => { if (t?.gone) say('drew into a texture that is gone'); }, framebufferTextureLayer: (_: number, _p: number, t: Thing | null) => { if (t?.gone) say('drew into a layer that is gone'); },
    bindVertexArray: (t: Thing | null) => { if (t?.gone) say('drew a shape that is gone'); },
    texStorage2D: store, texStorage3D: store, createProgram: () => ({}), createShader: () => ({}), createSampler: () => ({}), createQuery: () => ({}),
  };
  for (const kind of KINDS) {
    fns['create' + kind] = () => { const t: Thing = { kind, size: '', bytes: 0, gone: false }; card.things.add(t); return t; };
    fns['delete' + kind] = (t: Thing | null) => { if (!t) return; t.gone = true; card.things.delete(t); for (const [k, v] of bound) if (v === t) bound.set(k, null); };
  }
  return new Proxy(fns, { get: (o, k: string) => k in o ? o[k] : /^[A-Z][A-Z0-9_]+$/.test(k) ? number(k) : () => null });
}
const paper: unknown = new Proxy({}, { get: (_, k) => k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => paper, set: () => true });
class FakeCanvas { constructor(public width = 640, public height = 360) {} getContext(kind: string) { return kind === 'webgl2' ? fakeGL(this) : paper; } transferToImageBitmap() { return new FakeBitmap(this.width, this.height); } }

/** decoded pictures that were never closed */ export const pictures = new Set<object>();
class FakeBitmap { constructor(public width: number, public height: number) { pictures.add(this); } close() { pictures.delete(this); } }

/** what happens to a file on its way: throw = the line breaks, wait = it takes that long */
export const line = { asked: [] as string[], before: null as null | ((path: string) => unknown) };

export function plugIn(): HTMLCanvasElement {
  unplug(); // or the second time would take the stand-ins for the real thing
  const names = ['OffscreenCanvas', 'ImageBitmap', 'createImageBitmap', 'fetch'] as const, before = names.map(n => g[n]);
  g.OffscreenCanvas = FakeCanvas; g.ImageBitmap = FakeBitmap; g.createImageBitmap = async (from: { width?: number; height?: number }) => { await Promise.resolve(); return new FakeBitmap(from.width ?? 256, from.height ?? 256); };
  g.fetch = async (url: string, o: { signal?: AbortSignal } = {}) => {
    const path = url.replace(/^assets\//, ''); line.asked.push(path); await line.before?.(path); const f = Bun.file(join(ROOT, path)); if (o.signal?.aborted) throw o.signal.reason; if (!await f.exists()) return new Response(null, { status: 404 });
    return new Response(await f.arrayBuffer());
  };
  unplug = () => { names.forEach((n, i) => { g[n] = before[i]; }); line.before = null; unplug = () => {}; }; return new FakeCanvas() as unknown as HTMLCanvasElement;
}
export let unplug = () => {};
export const rest = (ms = 5) => new Promise(r => setTimeout(r, ms));
