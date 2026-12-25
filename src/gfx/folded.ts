import { fetchImage, fetchWhole, foldOf, shrink, type Cell, type Fold } from '../shared/files.ts';
import type { Device, Program, Tex, TexOptions } from './gl.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';

/**
 * Pictures of numbers: bumps, height, roughness, shade. While developing each is a file of its own. A finished build keeps their channels side by side in a grey picture, which weighs half as much
 * (tools/lighter.ts); here the graphics card puts them together again, so that nobody else has to know.
 */
let unfold: Program | null = null;
const FRAGMENT = `${HEAD}out vec4 o; uniform sampler2D uSheet; uniform vec2 uSize; uniform vec4 uR, uG, uB;
// one channel between its four nearest points; beyond the edge comes the other side again, as everywhere on these surfaces
float cell(vec4 a, vec2 uv) {
  if (a.z <= 0.0) return a.x; vec2 p = uv * a.zw - 0.5, i = floor(p), f = p - i; ivec2 s = ivec2(a.zw), at = ivec2(a.xy), u = (ivec2(i) + s) % s, v = (u + 1) % s;
  return mix(mix(texelFetch(uSheet, at + u, 0).r, texelFetch(uSheet, at + ivec2(v.x, u.y), 0).r, f.x), mix(texelFetch(uSheet, at + ivec2(u.x, v.y), 0).r, texelFetch(uSheet, at + v, 0).r, f.x), f.y);
}
void main() { vec2 uv = gl_FragCoord.xy / uSize; o = vec4(cell(uR, uv), cell(uG, uv), cell(uB, uv), 1.0); if (uB.z < 0.0) { vec2 n = o.rg * 2.0 - 1.0; o.b = sqrt(max(0.0, 1.0 - dot(n, n))) * 0.5 + 0.5; } }`;
/** asked for with all the others, so that nobody waits for it later */
export const prepare = (g: Device): Program => unfold ??= g.program('unfold', FULL_VERTEX, FRAGMENT);
const four = (c: Cell): [number, number, number, number] => c === null ? [1, 0, -1, 0] : typeof c === 'number' ? [c, 0, 0, 0] : c;

/** what was brought: `make` puts it on the card, one texture for every path, and may do so more than once; `close` lets go of it */
export interface Brought { make(g: Device, o?: Partial<TexOptions>): Tex[]; close(): void }
export async function bring(paths: string[]): Promise<Brought> {
  const folds = paths.map(foldOf), names = [...new Set(paths.map((p, i) => folds[i]?.[0] ?? p))], got = await Promise.allSettled(names.map((n, i) => folds.some(f => f?.[0] === n) ? fetchWhole(n) : fetchImage(n))), all = new Map<string, ImageBitmap>();
  got.forEach((j, i) => { if (j.status === 'fulfilled') all.set(names[i], j.value); }); const close = () => { for (const p of all.values()) p.close(); }; for (const j of got) if (j.status === 'rejected') { close(); throw j.reason; }
  return { close, make(g, o = {}) {
    const sheets = new Map<string, Tex>(), up = (n: string, format: 'r8' | 'rgba8', more: Partial<TexOptions>) => { const p = all.get(n)!, t = g.texture({ width: p.width, height: p.height, format, name: n, ...more }); g.upload(t, p); return t; };
    const out = paths.map((p, i) => { const f = folds[i]; if (!f) { const t = up(p, 'rgba8', o); g.mips(t); return t; } let s = sheets.get(f[0]); if (!s) sheets.set(f[0], s = up(f[0], 'r8', { filter: 'nearest' })); return draw(g, s, f, p, o); });
    for (const s of sheets.values()) g.freeTexture(s); return out;
  } };
}
function draw(g: Device, sheet: Tex, [, w, h, r, green, b]: Fold, path: string, o: Partial<TexOptions>): Tex {
  const p = prepare(g), k = shrink(path, w, h), t = g.texture({ width: Math.round(w * k), height: Math.round(h * k), format: 'rgba8', name: path, ...o }), target = g.target([t], null);
  g.setTarget(target); g.blend('none'); g.colorWrite(true); p.use().t('uSheet', sheet).f('uSize', t.width, t.height).f('uR', ...four(r)).f('uG', ...four(green)).f('uB', ...four(b)); g.full(p); g.freeTarget(target, false); g.mips(t); return t;
}
export async function dataTex(g: Device, path: string, o: Partial<TexOptions> = {}): Promise<Tex> { const p = await bring([path]); try { return p.make(g, o)[0]; } finally { p.close(); } }
