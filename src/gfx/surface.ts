import type { Device, Program, Tex } from './gl.ts';
import { COMMON, GBUFFER_WRITE, HEAD, SHADOW, SURFACE } from './glsl.ts';

/**
 * A surface is written once, as two pieces of GLSL, and compiled for each pass that needs it:
 *   vertex:  void vertexMain(out vec3 rel, out vec3 prevRel, out vec3 normal)   positions are relative to the camera
 *   surface: void surfaceMain(inout Surf s)                                     may discard
 * `shadow` (optional) is the body of `void shadowMain()` for things with holes in them; without it the depth pass has no work per pixel.
 */
export interface SurfaceDef {
  name: string;
  defines?: Record<string, string | number>;
  /** varying declarations without in/out, one per entry: 'vec2 vUV', 'flat uint vId' */
  varyings?: string[];
  /** uniforms and functions for both stages */
  common?: string;
  vertexHead?: string;
  vertex: string;
  surfaceHead?: string;
  surface: string;
  shadow?: string;
  twoSided?: boolean;
  /** leave out passes that are never used */
  passes?: ('g' | 'shadow' | 'probe')[];
}
export interface SurfacePrograms { g: Program; shadow: Program; probe: Program }

const vary = (list: string[], dir: 'in' | 'out') => list.map(v => (v.startsWith('flat ') ? `flat ${dir} ${v.slice(5)};` : `${dir} ${v};`)).join('\n');

/** programs already made, by everything that goes into them: coming back to a place costs nothing, and nothing piles up */
const made = new WeakMap<Device, Map<string, SurfacePrograms>>();
export function compileSurface(g: Device, d: SurfaceDef): SurfacePrograms {
  let all = made.get(g); if (!all) made.set(g, all = new Map());
  const key = JSON.stringify(d); let p = all.get(key);
  // A guest may have returned these programs to the driver between visits.
  if (!p || p.g?.disposed || p.shadow?.disposed || p.probe?.disposed) all.set(key, p = compile(g, d));
  return p;
}
function compile(g: Device, d: SurfaceDef): SurfacePrograms {
  const defines = Object.entries(d.defines ?? {}).map(([k, v]) => `#define ${k} ${v}`).join('\n');
  const list = d.varyings ?? [], passes = d.passes ?? ['g', 'shadow', 'probe'];
  const vs = (pass: string) => `${HEAD}#define ${pass}\n${defines}\n${COMMON}\n${d.common ?? ''}\n${d.vertexHead ?? ''}
${vary(list, 'out')}
#ifndef PASS_SHADOW
out vec3 vRel; out vec3 vNormal;
#endif
#ifdef PASS_G
out vec4 vNow; out vec4 vBefore;
#endif
void vertexMain(out vec3 rel, out vec3 prevRel, out vec3 normal) { ${d.vertex}\n}
void main() {
  vec3 rel, prevRel, normal; vertexMain(rel, prevRel, normal);
  gl_Position = uVP * vec4(rel, 1.0);
#ifndef PASS_SHADOW
  vRel = rel; vNormal = normal;
#endif
#ifdef PASS_G
  vNow = uVPn * vec4(rel, 1.0); vBefore = uPrevVPn * vec4(prevRel, 1.0);
#endif
}`;
  const surf = `${SURFACE}\n${d.surfaceHead ?? ''}\nin vec3 vRel; in vec3 vNormal;\nvoid surfaceMain(inout Surf s) { ${d.surface}\n}
Surf startSurf() {
  Surf s; s.albedo = vec3(0.5); s.rough = 0.8; s.param = 0.0; s.ao = 1.0; s.model = MODEL_PLAIN; s.rel = vRel; s.front = ${d.twoSided ? 'gl_FrontFacing' : 'true'};
  s.geo = normalize(vNormal); if (!s.front) s.geo = -s.geo; s.normal = s.geo; return s;
}`;
  const fsG = `${HEAD}#define PASS_G\n${defines}\n${COMMON}\n${d.common ?? ''}\n${vary(list, 'in')}\n${surf}\nin vec4 vNow; in vec4 vBefore;\n${GBUFFER_WRITE}
void main() { Surf s = startSurf(); surfaceMain(s); writeSurf(s, vNow, vBefore); }`;
  const fsShadow = d.shadow
    ? `${HEAD}#define PASS_SHADOW\n${defines}\n${COMMON}\n${d.common ?? ''}\n${vary(list, 'in')}\n${d.surfaceHead ?? ''}\nvoid main() { ${d.shadow}\n}`
    : `${HEAD}void main() {}`;
  // seen from the car's own surroundings picture: simple light, no reflections
  const fsProbe = `${HEAD}#define PASS_PROBE\n${defines}\n${COMMON}\n${SHADOW}\n${d.common ?? ''}\n${vary(list, 'in')}\n${surf}\nlayout(location = 0) out vec4 o0;
void main() {
  Surf s = startSurf(); surfaceMain(s);
  float nl = dot(s.normal, uSun.xyz), lit = sunShadow(s.rel, s.geo, 0.37); bool leaf = s.model == MODEL_LEAF;
  vec3 c = s.albedo * (shIrradiance(s.normal) * s.ao + uBounce.rgb * saturate(0.5 - 0.5 * s.normal.y) * s.ao);
  c += s.albedo * uSunCol.rgb * lit * (saturate(nl) + (leaf ? saturate(-nl) * s.param : 0.0)) / PI;
  if (s.model == MODEL_GLOW) c += s.albedo * s.param * 64.0;
  float od = fogDepth(s.rel); vec3 T = fogThrough(od), d = normalize(s.rel);
  o0 = vec4(c * T + (fogAmbient(d) + fogSun(d)) * (1.0 - T), 1.0);
}`;
  const make = (pass: 'g' | 'shadow' | 'probe', fs: string) => passes.includes(pass) ? g.program(`${d.name}:${pass}`, vs(`PASS_${pass.toUpperCase()}`), fs) : (null as unknown as Program);
  return { g: make('g', fsG), shadow: make('shadow', fsShadow), probe: make('probe', fsProbe) };
}

/** shared textures every probe-pass program needs */
export function bindShadow(g: Device, p: Program, atlas: Tex | null, lamps: Tex | null = null) { if (lamps) p.t('uLampShadow', lamps, g.shadowSampler); if (atlas) p.t('uShadow', atlas, g.shadowSampler).t('uShadowRaw', atlas, g.nearestSampler); }
