import type { CarId, Ground, SceneFrame, StageData, Thud, VehicleState } from '../contracts.ts';
import { ArenaGround } from '../stage/arena-ground.ts';
import { Wares } from './arena/wares.ts';
import { sphereVisible } from './frame.ts';
import type { Effects } from './fx/index.ts';
import type { Mesh, Tex } from './gl.ts';
import { uploadPart } from './glb.ts';
import type { IdList } from './ids.ts';
import { LAMP_VIEW } from './lamps.ts';
import { Loose, MOST, TAPES, thingsOf, type Body, type Hands, type Strip } from './loose.ts';
import { pieceParts } from './loosemesh.ts';
import type { Site } from './props/index.ts';
import { propSurface } from './props/material.ts';
import { REAR_VIEW } from './rear.ts';
import type { Drawable, Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfaceDef } from './surface.ts';

/** a piece = 5 texels: place and bend, turn, the same two for the picture before, size and colour. A tape = 13 points of 4 texels: place, which way its edge points, and both for the picture before */
const TEXELS = 5, PER_ROW = 48, WIDTH = TEXELS * PER_ROW, ROWS = Math.ceil(MOST / PER_ROW), POINTS = 13, TAPES_PER_ROW = 4, HEIGHT = ROWS + TAPES / TAPES_PER_ROW, VIEWS = 13;

/** painted like everything else beside the road (props/material.ts), but free to turn any way */
const surface: SurfaceDef = {
  ...propSurface, name: 'loose', varyings: [...propSurface.varyings!, 'vec2 vSnow'], surfaceHead: `${propSurface.surfaceHead}
    #undef SNOWED
    #undef SNOW_UP
    #define SNOWED (vSnow.x > 0.0)
    #define SNOW_UP vSnow.y
  `,
  vertexHead: `${propSurface.vertexHead}
    uniform sampler2D uLoose;
    uniform vec3 uPivot, uBend; /* the centre of gravity in the model; its long axis over half its length */
    uniform float uRaise;
    vec4 tapeAt(int id, int point, int k) { return texelFetch(uLoose, ivec2((id % ${TAPES_PER_ROW}) * ${POINTS * 4} + clamp(point, 0, ${POINTS - 1}) * 4 + k, ${ROWS} + id / ${TAPES_PER_ROW}), 0); }
    vec3 tapeCurve(int id, int i, float f, int k) {
      vec3 a = tapeAt(id, i - 1, k).xyz, b = tapeAt(id, i, k).xyz, c = tapeAt(id, i + 1, k).xyz, d = tapeAt(id, i + 2, k).xyz;
      return b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
    }
  `,
  vertex: `
    int id = int(fetchId(gl_InstanceID));
    float seed = 0.5; vSnow = vec2(0.0);
    if (uMode == 2) {
      float u = clamp(aPosition.x + 0.5, 0.0, 1.0) * ${(POINTS - 1).toFixed(1)}; int i = min(int(u), ${POINTS - 2}); float f = u - float(i);
      vec3 here = tapeCurve(id, i, f, 0), along = normalize(tapeCurve(id, i, min(1.0, f + 0.1), 0) - tapeCurve(id, i, max(0.0, f - 0.1), 0) + vec3(1e-5, 0.0, 0.0));
      vec3 edge = normalize(mix(tapeAt(id, i, 1).xyz, tapeAt(id, i + 1, 1).xyz, f) + vec3(0.0, 1e-5, 0.0)), face = cross(along, edge);
      float high = aPosition.y - 0.9215; rel = here - uCam.xyz + edge * high + face * aPosition.z; normal = face * sign(aNormal.z + 1e-4);
      #ifdef PASS_G
      prevRel = tapeCurve(id, i, f, 2) - uCam.xyz + uCamDelta.xyz + normalize(mix(tapeAt(id, i, 3).xyz, tapeAt(id, i + 1, 3).xyz, f) + vec3(0.0, 1e-5, 0.0)) * high + face * aPosition.z;
      #endif
    } else {
      ivec2 at = ivec2((id % ${PER_ROW}) * ${TEXELS}, id / ${PER_ROW}); vec4 place = texelFetch(uLoose, at, 0), turn = texelFetch(uLoose, at + ivec2(1, 0), 0), size = texelFetch(uLoose, at + ivec2(4, 0), 0); seed = fract(size.w);
      float snow = floor(size.w) / 64.0; vSnow = vec2(snow, aNormal.y - 1.45 * (1.0 - snow)); /* it goes from the sides to the top */
      vec3 own = aPosition - uPivot; float bow = dot(own, uBend); bow = bow * bow - 0.35;
      vec3 now = (own + windOffset(aPosition, uTime.x, seed, 1.0)) * size.xyz + vec3(0.0, 0.0, place.w * bow);
      rel = place.xyz - uCam.xyz + qrot(turn, now); normal = qrot(turn, aNormal / size.xyz);
      #ifdef PASS_G
      vec4 was = texelFetch(uLoose, at + ivec2(2, 0), 0), turned = texelFetch(uLoose, at + ivec2(3, 0), 0);
      vec3 then = (own + windOffset(aPosition, uTime.w, seed, 1.0)) * size.xyz + vec3(0.0, 0.0, was.w * bow);
      prevRel = was.xyz - uCam.xyz + uCamDelta.xyz + qrot(turned, then);
      #endif
    }
    vUV = aUv; vLocal = aPosition + vec3(0.0, uRaise, 0.0); vTint = aColor.rgb; vTile = int(aColor.a * 255.0 + 0.5); vMode = 0; vSeed = seed;
  `,
};

export { surface as looseSurface, WIDTH };

interface Model { mesh: Mesh; pivot: readonly number[]; bend: readonly number[]; /** pieces that have no place on the thing they come from: the dirt near the ground is not for them */ raise: number; mode: number; list: Uint16Array; n: number; bases: Uint32Array; counts: Uint32Array }
/** what a piece looked like in the last picture */
interface Seen { body: Body | null; model: Model | null; was: Float64Array; settled: boolean }
interface Taped { strip: Strip | null; was: Float32Array; settled: boolean }

/** The pieces of src/gfx/loose.ts in the picture: nothing is sent, listed or drawn before the first thing has been knocked over. */
export class LooseThings implements Drawable, Hands {
  /** the sounds of the last picture */ readonly thuds: Thud[] = []; loose: Loose | null = null;
  wares: Wares | null = null;
  private programs; private tex: Tex; private readonly data = new Float32Array(WIDTH * HEIGHT * 4); private models = new Map<string, Model>(); private readonly seen: Seen[] = []; private readonly taped: Taped[] = []; private site: Site | null = null; private now = 0; private readonly dirty = new Uint8Array(HEIGHT); private readonly row = { y: 0, width: WIDTH, height: 1 };
  constructor(private r: Renderer, private fx: Effects) { this.programs = compileSurface(r.g, surface); this.tex = r.g.texture({ width: WIDTH, height: HEIGHT, format: 'rgba32f', filter: 'nearest', name: 'loose things' }); }

  load(stage: StageData, ground: Ground, site: Site | null) {
    const g = this.r.g; for (const m of this.models.values()) g.freeMesh(m.mesh); this.models.clear(); this.wares = null; this.loose = null; this.site = site; this.forget(); if (!site?.catalog) return;
    const parts = pieceParts(site.catalog);
    if (ground instanceof ArenaGround && (ground.stock.length || stage.spec.arena === 'survive')) {
      this.wares = new Wares(ground);
      for (const [name, part] of this.wares.parts) parts.set(name, part);
    }
    for (const [name, part] of parts) {
      const mesh = uploadPart(g, part, new Uint8Array(part.position.length / 3 * 4)), own = /^(lump|rail|half|shard)/.test(name);
      this.models.set(name, { mesh, pivot: [0, 0, 0], bend: [0, 0, 0], raise: own ? 0.6 : 0, mode: name === 'tape' ? 2 : name === 'flag' ? 3 : 0, list: new Uint16Array(name === 'tape' ? TAPES : MOST), n: 0, bases: new Uint32Array(VIEWS), counts: new Uint32Array(VIEWS) });
    }
    site.catalog = null; // the models have gone to the card; nobody needs them here any more
    this.loose = new Loose(thingsOf(site.props), ground, stage.colliders, site.people.map(p => ({ x: p.homeX, y: p.y, z: p.homeZ, r: 0.9 })), site.snowy, this); this.close(false);
  }
  /** whether what shuts the longer way of a circuit stands there */
  close(shut: boolean) { const { site, loose } = this; if (!site) return; site.gone.fill(shut ? 0 : 1, site.shut); if (loose) loose.away = shut ? Infinity : site.shut; this.reset(); }
  /** everything stands again */
  reset() { this.loose?.reset(); this.forget(); }
  private forget() { for (const s of this.seen) { s.body = s.model = null; } for (const t of this.taped) t.strip = null; this.thuds.length = 0; }

  update(scene: SceneFrame, id: CarId | undefined, now: number) {
    this.thuds.length = 0; const w = this.loose; if (!w) return; this.now = now; const other = scene.rival;
    if (this.wares && scene.events.length) this.wares.scatter(w, scene);
    if (id === 'fishtank') this.duck(scene.events);
    if (other?.id === 'fishtank') this.duck(other.events);
    if (scene.reel && id) w.replay(scene.reel, id); else w.live(scene.dt, id ? scene.car : null, id ?? 'vesper', other ? other.car as VehicleState : null, other?.id); this.send(w, scene.dt);
  }

  private duck(events: SceneFrame['events']) {
    for (const e of events) if (e.type === 'trick' && e.what === 'fire') {
      for (const p of this.site!.people) {
        if (p.escaping || p.hold > 0 || (p.x - e.pos[0]) ** 2 + (p.z - e.pos[2]) ** 2 > 24 * 24) continue;
        p.duck = .54 + .14 * p.phase; p.jump = 0;
      }
    }
  }

  // what follows from it elsewhere
  shed(...a: Parameters<Hands['shed']>) { this.fx.shed(this.now, ...a); }
  thud(what: Thud['what'], speed: number, x: number, y: number, z: number) { if (this.thuds.length < 10) this.thuds.push({ what, speed, pos: [x, y, z] }); }
  hide(id: number, away: boolean) { this.site!.gone[id] = away ? 1 : 0; }
  sway(id: number, feet: ArrayLike<number>) { this.site!.sway(id, feet); }

  private modelOf(b: Body): Model | null {
    const m = this.models.get(b.name === 'arrow' || b.name === 'sign' || b.name === 'block' || b.name === 'fragment' ? b.model : b.name); if (!m) return null; const s = b.shape;
    if (s.flex) { const i = s.half[0] > s.half[1] ? 0 : 1; m.bend = i ? [0, 1 / s.half[1], 0] : [1 / s.half[0], 0, 0]; } m.pivot = s.at; return m;
  }
  /** what has moved goes to the card, and once more when it has stopped */
  private send(w: Loose, dt: number) {
    const { data, dirty } = this, ahead = w.left; let any = false;
    for (let i = 0; i < w.bodies.length; i++) {
      const b = w.bodies[i], s = this.seen[i] ??= { body: null, model: null, was: new Float64Array(8), settled: true }, other = s.body !== b || b.fresh; if (other) { s.body = b; s.model = this.modelOf(b); s.settled = false; }
      const going = b.moved || !b.asleep && dt > 0; if (!going && s.settled) continue; b.moved = false; s.settled = !going && !other;
      const o = i * TEXELS * 4, k = b.asleep || b.root ? 0 : ahead / 2, q = b.q, wx = b.wx * k, wy = b.wy * k, wz = b.wz * k, was = s.was;
      let x = q[0] + wx * q[3] + wy * q[2] - wz * q[1], y = q[1] + wy * q[3] + wz * q[0] - wx * q[2], z = q[2] + wz * q[3] + wx * q[1] - wy * q[0], c = q[3] - wx * q[0] - wy * q[1] - wz * q[2]; const l = 1 / Math.sqrt(x * x + y * y + z * z + c * c); x *= l; y *= l; z *= l; c *= l;
      data[o] = b.x + b.vx * k * 2; data[o + 1] = b.y + b.vy * k * 2; data[o + 2] = b.z + b.vz * k * 2; data[o + 3] = b.bend; data[o + 4] = x; data[o + 5] = y; data[o + 6] = z; data[o + 7] = c;
      if (other) for (let j = 0; j < 8; j++) was[j] = data[o + j]; for (let j = 0; j < 8; j++) { data[o + 8 + j] = was[j]; was[j] = data[o + j]; }
      data[o + 16] = b.scale[0]; data[o + 17] = b.scale[1]; data[o + 18] = b.scale[2]; data[o + 19] = b.tone * 0.999 + Math.ceil(b.snow * 64); b.fresh = false; dirty[Math.floor(i / PER_ROW)] = 1; any = true;
    }
    for (let i = 0; i < Math.min(TAPES, w.strips.length); i++) {
      const s = w.strips[i], t = this.taped[i] ??= { strip: null, was: new Float32Array(POINTS * 8), settled: true }, other = t.strip !== s; if (other) { t.strip = s; t.settled = false; } if (!s.moved && t.settled) continue; t.settled = !s.moved && !other; s.moved = false;
      this.ribbon(s, (ROWS + Math.floor(i / TAPES_PER_ROW)) * WIDTH * 4 + (i % TAPES_PER_ROW) * POINTS * 16, t.was, other); dirty[ROWS + Math.floor(i / TAPES_PER_ROW)] = 1; any = true;
    }
    if (any) for (let y = 0; y < HEIGHT; y++) if (dirty[y]) { dirty[y] = 0; this.row.y = y; this.r.g.upload(this.tex, data.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), this.row); }
  }
  /** a tape flutters round its own line while it flies and lies flat on the ground */
  private ribbon(s: Strip, o: number, was: Float32Array, first: boolean) {
    const p = s.p, d = this.data, n = POINTS - 1; let lx = 0, ly = 1, lz = 0;
    for (let i = 0; i <= n; i++) {
      const j = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(n, i + 1) * 3; let tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2]; const l = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= l; ty *= l; tz *= l; let x: number, y: number, z: number;
      if (s.low[i]) { const k = 1 / (Math.sqrt(tx * tx + tz * tz) || 1); x = -tz * k; y = 0; z = tx * k; } else {
        let ux = -ty * tx, uy = 1 - ty * ty, uz = -ty * tz; const k = Math.sqrt(ux * ux + uy * uy + uz * uz); if (k < 0.05) { ux = 1; uy = uz = 0; } else { ux /= k; uy /= k; uz /= k; }
        const twist = Math.min(1, s.age * 5) * (Math.sin(s.age * 11 + i * 0.75 + s.seed * 20) * 0.9 + Math.sin(s.age * 6.3 - i * 1.3) * 0.7), c = Math.cos(twist), e = Math.sin(twist); x = ux * c + (ty * uz - tz * uy) * e; y = uy * c + (tz * ux - tx * uz) * e; z = uz * c + (tx * uy - ty * ux) * e;
      }
      if (x * lx + y * ly + z * lz < 0) { x = -x; y = -y; z = -z; } lx = x; ly = y; lz = z; const k = o + i * 16, w = i * 8; d[k] = p[j]; d[k + 1] = p[j + 1]; d[k + 2] = p[j + 2]; d[k + 4] = x; d[k + 5] = y; d[k + 6] = z;
      if (first) for (let e = 0; e < 8; e++) was[w + e] = d[k + e]; for (let e = 0; e < 8; e++) { d[k + 8 + e] = was[w + e]; was[w + e] = d[k + e]; }
    }
  }

  collect(kind: 'main' | 'shadow' | 'probe', index: number, view: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, ids: IdList) {
    const w = this.loose; if (!w || !w.bodies.length && !w.strips.length) return; const slot = kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 6 + index; for (const m of this.models.values()) { m.n = 0; m.counts[slot] = 0; }
    if (kind === 'shadow' && index > 1 && index !== LAMP_VIEW || kind === 'probe' && index !== REAR_VIEW) return; // too small for the far shadows and for the mirror images on the paint
    const eye = this.r.view.pos, far = kind === 'main' ? 190 * Math.min(2, this.r.view.zoom) : kind === 'shadow' ? 75 : 90, cx = view.pos[0], cy = view.pos[1], cz = view.pos[2], sees = (x: number, y: number, z: number, r: number) => (x - eye[0]) ** 2 + (z - eye[2]) ** 2 < far * far && sphereVisible(view.planes, view.planeCount, x - cx, y - cy, z - cz, r);
    for (let i = 0; i < w.bodies.length; i++) { const b = w.bodies[i], m = this.seen[i]?.model; if (m && sees(b.x, b.y, b.z, b.reach + 0.25)) m.list[m.n++] = i; }
    const tape = this.models.get('tape'); if (tape) for (let i = 0; i < Math.min(TAPES, w.strips.length); i++) { const p = w.strips[i].p; if (sees(p[18], p[19], p[20], 3.5)) tape.list[tape.n++] = i; }
    for (const m of this.models.values()) { if (!m.n || !ids.room(m.n)) continue; m.bases[slot] = ids.mark; m.counts[slot] = m.n; for (let i = 0; i < m.n; i++) ids.push(m.list[i]); }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    const w = this.loose, s = this.site; if (!w || !s || !w.bodies.length && !w.strips.length) return; const slot = pass === 'g' ? 0 : pass === 'shadow' ? 1 + index : 6 + index; let ready = false; const g = this.r.g, p = this.programs[pass];
    for (const m of this.models.values()) {
      const n = m.counts[slot]; if (!n) continue;
      if (!ready) { ready = true; p.use().t('uLoose', this.tex).t('uPropAtlas', s.atlas).t('uPeople', s.atlas).f('uHomely', 0); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); g.cull('back'); }
      p.i('uMode', m.mode).f('uPivot', m.pivot[0], m.pivot[1], m.pivot[2]).f('uBend', m.bend[0], m.bend[1], m.bend[2]).f('uRaise', m.raise); ids.bind(p, m.bases[slot]); g.draw(m.mesh, n);
    }
  }
}
