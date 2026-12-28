import type { StageData } from '../contracts.ts';
import type { Device, Mesh, Program, Target, Tex } from './gl.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';
import type { V3 } from './mat.ts';
import type { Kind } from './flora.ts';

/**
 * The stage seen from straight above, as pictures: height of the ground, height and thickness of the trees, and how much sky every place sees.
 * The light uses them for the gloom under trees; reflections trace rays through them.
 */
export class WorldMaps {
  readonly size: number; readonly bounds: [number, number, number, number]; // x0 z0 1/w 1/h
  readonly ground: Tex; readonly canopy: Tex; readonly open: Tex;
  /** how much of the sun reaches the ground (x) and the treetops (y) all over the land, for places beyond the shadow pictures */
  far: Tex; wide: [number, number, number, number] = [0, 0, 0, 0];
  constructor(private g: Device, stage: StageData, drawGround: (level: number, bounds: [number, number, number, number]) => void, trees: { kind: Kind; data: Float32Array; count: number }[], sun: V3 | null, size = 2048) {
    this.size = size; const b = stage.terrain.bounds, span = Math.max(b.x1 - b.x0, b.z1 - b.z0), x0 = (b.x0 + b.x1 - span) / 2, z0 = (b.z0 + b.z1 - span) / 2; this.bounds = [x0, z0, 1 / span, 1 / span];
    this.ground = g.texture({ width: size, height: size, format: 'r32f', levels: 0, filter: 'mip', name: 'map ground' }); this.canopy = g.texture({ width: size, height: size, format: 'rgba16f', levels: 0, filter: 'mip', name: 'map canopy' }); this.open = g.texture({ width: size / 2, height: size / 2, format: 'rgba8', name: 'map openness' });
    const heights = (into: Tex, bounds: [number, number, number, number]) => { const t = g.target([into], null); g.setTarget(t); g.blend('none'); g.depth(false, false); g.cull('none'); g.clearColor(0, stage.terrain.minY); for (let l = 4; l >= 0; l--) drawGround(l, bounds); g.freeTarget(t, false); };
    heights(this.ground, this.bounds); g.mips(this.ground); this.trees(trees, this.canopy, this.bounds, 2); g.mips(this.canopy); this.sky();
    this.far = g.texture({ width: sun ? size : 1, height: sun ? size : 1, format: 'rg8', name: 'map far sun' });
    if (sun) {
      const box = [1e9, 1e9, -1e9, -1e9]; for (const { kind, data, count } of trees) if (kind.entry.kind === 'tree') for (let i = 0; i < count; i++) { const x = data[i * 8], z = data[i * 8 + 2]; if (x < box[0]) box[0] = x; if (z < box[1]) box[1] = z; if (x > box[2]) box[2] = x; if (z > box[3]) box[3] = z; }
      if (box[2] > box[0]) {
        const w = Math.max(box[2] - box[0], box[3] - box[1]) + 160; this.wide = [(box[0] + box[2] - w) / 2, (box[1] + box[3] - w) / 2, 1 / w, 1 / w];
        const land = g.texture({ width: size, height: size, format: 'r32f', name: 'wide ground' }), wood = g.texture({ width: size, height: size, format: 'rgba16f', name: 'wide canopy' }); heights(land, this.wide); this.trees(trees, wood, this.wide, 1.35); this.shade(land, wood, sun); g.freeTexture(land); g.freeTexture(wood);
      }
    }
  }
  /** `least` = smallest crown radius in dots of the map */
  private trees(list: { kind: Kind; data: Float32Array; count: number }[], into: Tex, bounds: [number, number, number, number], least: number) {
    const g = this.g, t = g.target([into], null); g.setTarget(t); g.clearColor(0); g.blend('max'); g.depth(false, false); g.cull('none'); const p = disc(g).use();
    for (const { kind, data, count } of list) {
      const e = kind.entry; if (!count || (e.kind !== 'tree' && !(e.kind === 'sapling' && e.height > 1.5))) continue; const inst = new Float32Array(count * 4); for (let i = 0; i < count; i++) { inst[i * 4] = data[i * 8]; inst[i * 4 + 1] = data[i * 8 + 1]; inst[i * 4 + 2] = data[i * 8 + 2]; inst[i * 4 + 3] = data[i * 8 + 4]; }
      const airy = /birch|larch|olive|acacia|dead/.test(kind.name) ? 0.45 : 1;
      const m: Mesh = g.mesh({ data: [{ bytes: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), stride: 8, attributes: [{ name: 'position', loc: 0, size: 2, type: 'f32', offset: 0 }] }, { bytes: inst, stride: 16, attributes: [{ name: 'instance', loc: 7, size: 4, type: 'f32', offset: 0, divisor: 1 }] }], index: new Uint16Array([0, 1, 2, 0, 2, 3]) });
      p.f('uMapB', ...bounds).f('uTree', kind.height, Math.max(e.crownRadius, least / this.size / bounds[2]) * 0.95, e.kind === 'tree' ? 0.3 : 0.05, airy); g.draw(m, count); g.freeMesh(m);
    }
    g.blend('none'); g.freeTarget(t, false);
  }
  /** walk from every place towards the sun, through crowns and against hills */
  private shade(land: Tex, wood: Tex, sun: V3) {
    const g = this.g, flat = Math.hypot(sun[0], sun[2]), t = g.target([this.far], null), p = shade(g); g.setTarget(t); g.blend('none'); g.depth(false, false); g.cull('none'); p.use().t('uGround', land).t('uCanopy', wood).f('uMapB', ...this.wide).f('uWay', sun[0] / flat, sun[2] / flat, sun[1] / flat, 1 / this.size / this.wide[2]); const n = 4, s = this.size / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.scissor(true, i * s, j * s, s, s); g.full(p); g.gl.flush(); } g.scissor(false); g.freeTarget(t, false);
  }
  /** march short rays towards many parts of the sky from just above the ground */
  private sky() {
    const g = this.g, t = g.target([this.open], null), p = sky(g); g.setTarget(t); g.blend('none'); p.use().t('uGround', this.ground).t('uCanopy', this.canopy).f('uMapB', ...this.bounds); const n = 4, s = this.size / 2 / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.scissor(true, i * s, j * s, s, s); g.full(p); g.gl.flush(); } g.scissor(false); g.freeTarget(t, false);
  }
  bind(p: Program) { p.t('uGroundMap', this.ground).t('uCanopyMap', this.canopy).t('uOpen', this.open); }
  dispose() { this.g.freeTexture(this.ground); this.g.freeTexture(this.canopy); this.g.freeTexture(this.open); this.g.freeTexture(this.far); }
}
const P: { disc: Program | null; sky: Program | null; shade: Program | null } = { disc: null, sky: null, shade: null };
const disc = (g: Device): Program => P.disc ??= g.program('map:trees', `${HEAD}layout(location = 0) in vec2 aPosition; layout(location = 7) in vec4 aInstance; uniform vec4 uMapB; uniform vec4 uTree; out vec2 vQ; out float vH;
void main() { vQ = aPosition; vH = uTree.x * aInstance.w; vec2 p = (aInstance.xz + aPosition * uTree.y * aInstance.w - uMapB.xy) * uMapB.zw; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`, `${HEAD}in vec2 vQ; in float vH; uniform vec4 uTree; layout(location = 0) out vec4 o;
void main() { float r = length(vQ); if (r > 1.0) discard; o = vec4(vH * (1.0 - r * 0.35), (1.0 - r * r) * uTree.w, vH * uTree.z, 1.0); }`);
const shade = (g: Device): Program => P.shade ??= g.program('map:shade', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o; uniform sampler2D uGround, uCanopy; uniform vec4 uMapB, uWay; /* direction on the map, climb per metre, size of a dot */
float walk(float y0) {
  float t = 0.0, st = uWay.w, tau = 0.0, slant = sqrt(1.0 + uWay.z * uWay.z) * 1.8;
  for (int i = 0; i < 36; i++) { if (i > 15) st *= 1.12; t += i == 0 ? st * 0.6 : st; float climb = t * uWay.z; if (climb > 60.0) break; vec2 q = vUV + uWay.xy * t * uMapB.zw; float up = y0 + climb - textureLod(uGround, q, 0.0).r; if (up < -0.5) return 0.0; vec3 c = textureLod(uCanopy, q, 0.0).rgb; if (up < c.r) tau += st * slant * c.g * (up > c.b ? 1.0 : 0.12); }
  return exp(-tau);
}
void main() { float g = textureLod(uGround, vUV, 0.0).r, top = textureLod(uCanopy, vUV, 0.0).r; o = vec4(walk(g + 0.4), walk(g + max(top * 0.95, 1.0)), 0.0, 1.0); }`);
const sky = (g: Device): Program => P.sky ??= g.program('map:sky', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o; uniform sampler2D uGround, uCanopy; uniform vec4 uMapB;
void main() {
  float y0 = textureLod(uGround, vUV, 0.0).r + 1.0, total = 0.0, seen = 0.0; vec3 lean = vec3(0.0);
  for (int a = 0; a < 12; a++) { float az = (float(a) + 0.5) / 12.0 * 6.2831853; vec2 dir = vec2(cos(az), sin(az));
    for (int e = 0; e < 5; e++) { float el = (float(e) + 0.5) / 5.0 * 1.5708, se = sin(el), ce = cos(el), w = se * ce, tau = 0.0, last = 0.0; // light on level ground counts sin(el), and the ring's size cos(el)
      for (int i = 0; i < 12; i++) { float t = 1.2 * pow(1.38, float(i)); if (t * se > 32.0) break; vec2 q = vUV + dir * ce * t * uMapB.zw; float y = y0 + t * se, lod = max(0.0, log2(t * 0.12)); float gr = textureLod(uGround, q, lod * 0.5).r; if (y < gr) { tau = 9.0; break; }
        vec3 c = textureLod(uCanopy, q, lod).rgb; float up = y - gr; if (up < c.r && up > c.b) tau += (t - last) * c.g * 0.36; else if (up < c.b) tau += (t - last) * c.g * 0.05; last = t; }
      float v = exp(-tau); seen += v * w; total += w; lean += vec3(dir.x * ce, se, dir.y * ce) * v * w; } }
  seen /= total; lean = normalize(lean + vec3(0.0, 1e-3, 0.0)); o = vec4(seen, lean * 0.5 + 0.5); }`);
export const mapPrograms = (g: Device): Program[] => [disc(g), sky(g), shade(g)];
export type { Target };

export const MAPS_GLSL = `uniform sampler2D uGroundMap, uCanopyMap, uOpen;
/** x = share of the sky seen from here, yzw = where the opening is */
vec4 openness(vec3 world) {
  vec2 uv = (world.xz - uMap.xy) * uMap.zw; vec2 b = min(uv, 1.0 - uv); float inside = smoothstep(0.0, 0.02, min(b.x, b.y)); if (uMap.z <= 0.0 || inside <= 0.0) return vec4(1.0, 0.0, 1.0, 0.0);
  vec4 o = textureLod(uOpen, uv, 0.0); o.yzw = o.yzw * 2.0 - 1.0; float up = world.y - textureLod(uGroundMap, uv, 0.0).r, top = textureLod(uCanopyMap, uv, 3.0).r;
  o.x = mix(o.x, 1.0, smoothstep(0.25, 1.05, up / max(top, 6.0))); return mix(vec4(1.0, 0.0, 1.0, 0.0), o, inside);
}
`;
