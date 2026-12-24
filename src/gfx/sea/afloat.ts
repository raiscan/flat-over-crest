import type { PropPlacement, SceneFrame, StageData } from '../../contracts.ts';
import type { Mesh, Tex } from '../gl.ts';
import { fetchImage } from '../../shared/files.ts';
import { loadGLB, mergeParts, uploadPart } from '../glb.ts';
import { propSurface } from '../props/material.ts';
import type { Renderer } from '../renderer.ts';
import { compileSurface, type SurfaceDef, type SurfacePrograms } from '../surface.ts';
import type { Sea } from './index.ts';
import { SEA_COMMON } from './shaders.ts';
import { boatAt, BURSTS, GROWN, LASTS, NOSE, SHOW, SPINE, TAIL, whaleAt } from './show.ts';

/** Boats ride on the same swell as the water (it is the same formula), and the whale bends along its spine. */
const surface: SurfaceDef = {
  name: 'afloat', passes: ['g'], varyings: propSurface.varyings, common: SEA_COMMON,
  vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv; layout(location=4) in vec4 aColor;
    uniform vec4 uAt, uAtOld; /* x, z, yaw; 1 = the whale */ uniform vec4 uSpine[${SPINE}], uSpineOld[${SPINE}]; uniform float uOwn;
    vec3 headed(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
    float waveAt(vec2 xz, vec4 beat) { Shore s = shoreAt(xz); return swellAt(s, depthAt(xz), beats(s, xz, beat)); }
    void ride(vec4 at, vec4 beat, float time, vec3 p, vec3 n, out vec3 pos, out vec3 nor) {
      vec2 f = vec2(-sin(at.z), -cos(at.z)) * 4.2, r = vec2(-f.y, f.x) * 0.42; float a = waveAt(at.xy + f, beat), b = waveAt(at.xy - f, beat), c = waveAt(at.xy + r, beat), d = waveAt(at.xy - r, beat), t = time * 1.1 + uOwn * 6.28, k = 0.5 + uWind.z;
      float pitch = (a - b) / 8.4 + 0.024 * sin(t * 0.93 + 1.7) * k, roll = (c - d) / 3.53 * 0.7 + 0.04 * sin(t * 1.21) * k; // along -z it goes, so the bow rises with -z
      pos = headed(vec3(p.x - p.y * roll, p.y + p.x * roll - p.z * pitch, p.z + p.y * pitch), at.z) + vec3(at.x, uSea.x + (a + b + c + d) * 0.25 + 0.08 * sin(t * 0.8) * k, at.y); nor = headed(normalize(vec3(n.x - n.y * roll, n.y + n.x * roll - n.z * pitch, n.z + n.y * pitch)), at.z);
    }
    void swim(vec4 at, vec4 spine[${SPINE}], vec4 beat, vec3 p, vec3 n, out vec3 pos, out vec3 nor) {
      float q = clamp((${TAIL.toFixed(1)} - p.z) * ${((SPINE - 1) / (TAIL - NOSE)).toFixed(5)}, 0.0, ${(SPINE - 1.001).toFixed(3)}); int i = int(q); vec4 a = spine[i], b = spine[i + 1], m = mix(a, b, q - float(i)); vec2 d = vec2(cos(m.z), sin(m.z)), u = vec2(-d.y, d.x); float c = cos(m.w), s = sin(m.w);
      vec2 v = vec2(p.x * c - p.y * s, p.x * s + p.y * c), w = vec2(n.x * c - n.y * s, n.x * s + n.y * c), o = m.xy + u * v.y, e = -d * n.z + u * w.y; pos = headed(vec3(v.x, o.y, -o.x) * ${GROWN.toFixed(2)}, at.z) + vec3(at.x, uSea.x + 0.7 * waveAt(at.xy, beat), at.y); nor = headed(vec3(w.x, e.y, -e.x), at.z);
    }`,
  vertex: `vec3 now, old, none; if (uAt.w > 0.5) { swim(uAt, uSpine, uBeat, aPosition, aNormal, now, normal); swim(uAtOld, uSpineOld, uBeatOld, aPosition, aNormal, old, none); } else { ride(uAt, uBeat, uTime.x, aPosition, aNormal, now, normal); ride(uAtOld, uBeatOld, uTime.w, aPosition, aNormal, old, none); }
    rel = now - uCam.xyz; prevRel = old - uCam.xyz + uCamDelta.xyz; vUV = aUv; vLocal = aPosition; vTint = aColor.rgb; vTile = int(aColor.a * 255.0 + 0.5); vMode = 0; vSeed = uOwn;`,
  surfaceHead: propSurface.surfaceHead, surface: propSurface.surface,
};
const MADE: { p: SurfacePrograms | null } = { p: null };
export function afloatProgram(r: Renderer): SurfacePrograms { return MADE.p ??= compileSurface(r.g, surface); }

/** most bursts and most white tracks at a time; four numbers and four more for each */
export const MOST = 8;
/** What boats and whales do to the water. burst: x, y, z, seconds since it was thrown up; kind (0 = none), how strong, a die. stir: x, z and which way it lies; how long, how wide, how white at its beginning and at its end */
export class Wakes { bursts = 0; stirs = 0; readonly burst = new Float32Array(MOST * 8); readonly stir = new Float32Array(MOST * 8);
  clear() { this.bursts = this.stirs = 0; }
  throwUp(x: number, y: number, z: number, age: number, kind: number, power: number, seed: number) { if (this.bursts < MOST) this.set(this.burst, this.bursts++, x, y, z, age, kind, power, seed, 0); }
  whiten(x: number, z: number, dx: number, dz: number, long: number, wide: number, power: number, end = power) { if (this.stirs < MOST) this.set(this.stir, this.stirs++, x, z, dx, dz, long, wide, power, end); }
  private set(a: Float32Array, i: number, p: number, q: number, r: number, s: number, t: number, u: number, v: number, w: number) { const o = i * 4, e = o + MOST * 4; a[o] = p; a[o + 1] = q; a[o + 2] = r; a[o + 3] = s; a[e] = t; a[e + 1] = u; a[e + 2] = v; a[e + 3] = w; }
}

interface Swimmer { place: PropPlacement; lods: Mesh[]; whale: boolean; at: Float32Array; old: Float32Array; spine: Float32Array; spineOld: Float32Array; since: number; shown: boolean; own: number }

/** The sailing boats, the fishing boat with its gulls, and the whale, which waits until somebody comes who can see it. */
export class Afloat {
  private list: Swimmer[] = []; private models = new Map<string, Mesh[]>(); private atlas: Tex | null = null; private spot = [0, 0]; private gone = false; private first = true;
  readonly wakes = new Wakes();
  constructor(private r: Renderer, private sea: Sea) {}
  async load(stage: StageData) {
    const own = stage.props.filter(p => p.type === 'sailer' || p.type === 'trawler' || p.type === 'whale'); if (!own.length) return; const g = this.r.g, [nodes, picture] = await Promise.all([loadGLB('props/sea.glb'), fetchImage('props/surfaces.webp')]);
    if (this.gone) { picture.close(); return; }
    this.atlas = g.texture({ width: picture.width, height: picture.height, format: 'srgb8a', levels: 6, filter: 'mip', aniso: 4, name: 'boats' }); g.upload(this.atlas, picture); g.mips(this.atlas); picture.close();
    for (const p of own) {
      let lods = this.models.get(p.type); if (!lods) this.models.set(p.type, lods = [0, 1, 2].map(q => { const n = nodes.find(n => n.name === `${p.type}/${q}`)!, part = n.parts.length === 1 ? n.parts[0] : mergeParts(n.parts); return uploadPart(g, part); }));
      this.list.push({ place: p, lods, whale: p.type === 'whale', at: new Float32Array(4), old: new Float32Array(4), spine: new Float32Array(SPINE * 4), spineOld: new Float32Array(SPINE * 4), since: -1, shown: false, own: ((p.seed ?? 0) % 97) / 97 });
    }
  }
  update(scene: SceneFrame, time: number) {
    const fresh = this.first || this.r.reset; this.first = false; const { wakes } = this; wakes.clear();
    for (const q of this.list) {
      const p = q.place; q.old.set(q.at); q.spineOld.set(q.spine);
      if (q.whale) {
        q.at[0] = p.x; q.at[1] = p.z; q.at[2] = p.yaw; q.at[3] = 1; const s = scene.car?.s ?? -1e9;
        if (q.since < 0 || time < q.since) { q.since = -1; if (s > p.s - 6 && s < p.s + 75) q.since = time; } else if (time - q.since > SHOW) q.since = s > p.s - 60 && s < p.s + 160 ? time : -1;
        const t = q.since < 0 ? -1 : time - q.since, was = q.shown; q.shown = whaleAt(t, q.spine); if (!was) q.spineOld.set(q.spine);
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), level = this.sea.coast.level;
        if (t > 0) for (const [at, ahead, kind, power] of BURSTS) { const age = t - at; if (age < 0) continue; const x = p.x + fx * ahead * GROWN, z = p.z + fz * ahead * GROWN; if (age < LASTS[kind]) wakes.throwUp(x, level + (kind === 1 ? 1.1 : 0.2), z, age, kind, power, at); if (kind === 2 && age < 13) wakes.whiten(x, z, fx, fz, 2, (4 + 7.5 * power) * (1 + 0.05 * age), (0.5 + 0.5 * power) * Math.min(1, age * 5) * Math.exp(-age * 0.2)); }
      } else {
        const yaw = boatAt(p, time, this.spot); q.at[0] = this.spot[0]; q.at[1] = this.spot[1]; q.at[2] = yaw; q.at[3] = 0; q.shown = true;
        if (p.type === 'trawler') for (let i = 0, x = q.at[0], z = q.at[1]; i < 5; i++) { boatAt(p, time - 3 * (i + 1), this.spot); const dx = this.spot[0] - x, dz = this.spot[1] - z, l = Math.hypot(dx, dz) || 1; wakes.whiten(x, z, dx / l, dz / l, l, 1.9 + 0.45 * i, 0.9 - 0.16 * i, 0.74 - 0.16 * i); x = this.spot[0]; z = this.spot[1]; } // it follows the way the boat has come
      }
      if (fresh) { q.old.set(q.at); q.spineOld.set(q.spine); }
    }
  }
  draw() {
    if (!this.atlas) return; const { r } = this, g = r.g, eye = r.view.pos; let p: SurfacePrograms['g'] | null = null;
    for (const q of this.list) {
      if (!q.shown) continue; const d = Math.hypot(q.at[0] - eye[0], q.at[1] - eye[2]) / Math.max(1, r.view.zoom); if (d > 2400) continue;
      if (!p) { p = afloatProgram(r).g.use(); this.sea.bind(p); p.t('uPropAtlas', this.atlas).t('uPeople', this.atlas).f('uSnowProps', 0).f('uHomely', 0); g.cull('back'); }
      p.v('uAt', q.at).v('uAtOld', q.old).v('uSpine', q.spine).v('uSpineOld', q.spineOld).f('uOwn', q.own); g.draw(q.lods[d < 75 ? 0 : d < 210 ? 1 : 2], 1);
    }
  }
  dispose() { this.gone = true; const g = this.r.g; for (const lods of this.models.values()) for (const m of lods) g.freeMesh(m); g.freeTexture(this.atlas); this.list.length = 0; }
}
