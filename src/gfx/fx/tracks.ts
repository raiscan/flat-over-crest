import { RACK } from '../../shared/cheese.ts';
import type { Device, Program, Target, Tex } from '../gl.ts';
import { COMMON, FULL_VERTEX } from '../glsl.ts';
import type { Renderer } from '../renderer.ts';
import { HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/**
 * Tyre marks: a square picture of the ground round the car that repeats over the whole world (the world position modulo its
 * size picks the texel), so nothing ever has to be moved. Each frame only the new piece of each wheel's track is drawn into it,
 * and the strips of ground that have just come into reach are wiped. Every second or so everything is dimmed by one step, so a
 * mark is gone after a few minutes.
 *
 *   r = groove: how far the tyre has pressed in (1 = about 5 cm in soft ground), with the tread pattern in it
 *   g = wiped: water, wet film or snow pushed aside (a drying line on wet tarmac, a dark line in a puddle)
 *   b = cleared: loose stones swept off the running line
 *   a = thrown: mud, water or dust flung down beside the track
 */
export const TRACK_SIZE = 48, TRACK_TEXELS = 2048;

/** for the terrain shader: `uTrack` in the Frame block = centre x, centre z, 1 / size, 1 when there is a map */
export const TRACK_GLSL = `uniform sampler2D uTrackMap;
vec4 trackAt(vec2 xz) {
  vec2 d = abs(xz - uTrack.xy) * uTrack.z; float inside = uTrack.w * smoothstep(0.49, 0.43, max(d.x, d.y));
  return textureLod(uTrackMap, xz * uTrack.z, 0.0) * inside;
}
`;

const STAMP_VERTEX = `${HEAD}${COMMON}
uniform vec4 uAB; uniform vec4 uShape; // from xz, to xz | half width, metres along at 'from', reach of the spatter, unused
out vec3 vQ;
const vec2 CORNER[6] = vec2[6](vec2(-1, 0), vec2(1, 0), vec2(1, 1), vec2(-1, 0), vec2(1, 1), vec2(-1, 1));
void main() {
  vec2 k = CORNER[gl_VertexID], a = uAB.xy, b = uAB.zw, along = b - a; float len = max(length(along), 1e-4); vec2 dir = along / len, side = vec2(dir.y, -dir.x); float reach = uShape.x * uShape.z;
  vec2 p = mix(a - dir * uShape.x, b + dir * uShape.x, k.y) + side * k.x * reach;
  vec2 uv = p * uTrack.z - floor(mix(a, b, 0.5) * uTrack.z) - vec2(gl_InstanceID & 1, gl_InstanceID >> 1);
  vQ = vec3(k.x * uShape.z, uShape.y + (k.y * (len + 2.0 * uShape.x) - uShape.x), 0.0); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;
const STAMP_FRAGMENT = `${HEAD}${COMMON}
in vec3 vQ; uniform vec4 uMark; layout(location = 0) out vec4 o;
void main() {
  float across = abs(vQ.x), inside = smoothstep(1.05, 0.82, across);
  // blocks of the tread, in a chevron
  float bar = smoothstep(-0.2, 0.2, sin((vQ.y + across * 0.05) * 6.2831853 / 0.085)), rib = smoothstep(0.1, 0.2, abs(fract(vQ.x * 1.5 + 0.5) - 0.5)), tread = mix(0.62, 1.0, bar * rib);
  float spat = hash21(floor(vec2(vQ.x * 9.0, vQ.y * 60.0))) * hash21(floor(vec2(vQ.x * 4.0 + 7.0, vQ.y * 23.0)));
  float beside = smoothstep(0.9, 1.15, across) * (smoothstep(1.9, 1.1, across) * 0.6 + smoothstep(uMark.w > 0.0 ? 6.0 : 1.2, 1.2, across) * step(0.42, spat) * spat);
  o = vec4(uMark.x * inside * tread, uMark.y * inside, uMark.z * smoothstep(1.5, 1.0, across), uMark.w * beside);
}`;

/** until the terrain shader reads the map itself, the marks are laid over the lit picture: darker in the groove, a dry line where water was pushed away */
const DECAL_FRAGMENT = `${HEAD}${VEIL_GLSL}${TRACK_GLSL}
in vec2 vUV; uniform vec4 uLook; layout(location = 0) out vec4 o;
void main() {
  float z = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r; if (z <= 0.0) discard;
  vec3 rel = viewRay(vUV) * linearDepth(z), world = rel + uCam.xyz; vec2 d = abs(world.xz - uTrack.xy) * uTrack.z; if (max(d.x, d.y) > 0.5) discard;
  float ground = textureLod(uGroundMap, (world.xz - uMap.xy) * uMap.zw, 0.0).r; float onGround = smoothstep(0.45, 0.2, abs(world.y - ground));
  vec4 t = trackAt(world.xz) * onGround * saturate(1.5 - length(rel) / 60.0); if (t.r + t.g + t.b + t.a < 0.01) discard;
  // pressed, damp ground is darker; swept gravel shows the firm bed; a wiped wet road loses its shine
  float dark = saturate(t.r * uLook.x + t.a * uLook.w + t.g * uLook.y + t.b * uLook.z);
  o = vec4(vec3(0.0), dark);
}`;

export class Tracks implements Veil {
  order = 5; readonly tex: Tex; private target: Target; private stamp: Program; private decal: Program;
  private ox = 0; private oz = 0; private fresh = true; /** eight tyres, four furrows from what they tow and one for each cheese */ private last = new Float64Array(3 * (12 + RACK)); private had = new Array<boolean>(12 + RACK).fill(false); private fadeAt = 0; private cx = 0; private cz = 0;
  /** draw the marks over the picture (until the terrain shader samples them itself) */
  asDecal = true; /** how dark groove, wiped, cleared and thrown are in the laid-over version */ look: [number, number, number, number] = [0.42, 0.16, 0.14, 0.36];
  /** seconds between dimming steps: 255 steps to nothing */ fadeEvery = 1.2;
  constructor(private r: Renderer) {
    const g = r.g; this.tex = g.texture({ width: TRACK_TEXELS, height: TRACK_TEXELS, format: 'rgba8', filter: 'linear', wrap: 'repeat', name: 'fx tracks' }); this.target = g.target([this.tex], null);
    this.stamp = g.program('fx:trackStamp', STAMP_VERTEX, STAMP_FRAGMENT); this.decal = g.program('fx:trackDecal', FULL_VERTEX, DECAL_FRAGMENT); this.fadeP = g.program('fx:trackFade', FULL_VERTEX, `${HEAD}layout(location = 0) out vec4 o; void main() { o = vec4(1.01 / 255.0); }`);
    this.clear();
  }
  private span = TRACK_SIZE;
  /** A whole climb fits in the same picture. Leave the grooves in it from one try to the next. */
  stage(length = 0) {
    this.span = length ? Math.max(TRACK_SIZE, length * 1.24) : TRACK_SIZE;
    this.fresh = true; this.clear();
  }
  get fixed() { return this.span > TRACK_SIZE; }
  clear() { if (!this.fixed) this.fresh = true; this.had.fill(false); }
  bind(p: Program) { p.t('uTrackMap', this.tex); }

  /** before anything is stamped this frame: follow the car, wipe what has come into reach, dim */
  begin(x: number, z: number, now: number) {
    if (this.fixed) { x = 0; z = -.4 * this.span; }
    const g = this.r.g, n = TRACK_TEXELS, cell = this.span / n, ox = Math.floor(x / cell) - n / 2, oz = Math.floor(z / cell) - n / 2;
    g.setTarget(this.target); g.blend('none'); g.depth(false, false); g.cull('none');
    if (this.fresh || Math.abs(ox - this.ox) >= n || Math.abs(oz - this.oz) >= n) { g.scissor(false); g.clearColor(0, 0, 0, 0, 0); this.fresh = false; }
    else {
      const strip = (from: number, to: number, upright: boolean) => {
        if (from === to) return; let a = Math.min(from, to), count = Math.abs(to - from); a = ((a % n) + n) % n;
        while (count > 0) { const w = Math.min(count, n - a); if (upright) g.scissor(true, a, 0, w, n); else g.scissor(true, 0, a, n, w); g.clearColor(0, 0, 0, 0, 0); count -= w; a = 0; }
      };
      strip(this.ox, ox, true); strip(this.oz, oz, false); g.scissor(false);
    }
    this.ox = ox; this.oz = oz; this.cx = x; this.cz = z;
    if (now - this.fadeAt > this.fadeEvery || now < this.fadeAt) {
      // take one step off everything: dst - src, which the device has no name for, so the equation is set by hand and the device told to forget its blend state
      this.fadeAt = now; const gl = g.gl; g.blend('add'); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); this.fade(g);
      g.blend('none');
    }
    this.r.main.set4('Track', x, z, 1 / this.span, 1);
  }
  private fadeP: Program;
  private fade(g: Device) { g.full(this.fadeP); }

  /** one wheel's new piece of track. along = metres this wheel has rolled so far. */
  mark(wheel: number, x: number, z: number, along: number, halfWidth: number, groove: number, wiped: number, cleared: number, thrown: number) {
    const l = this.last, o = wheel * 3, had = this.had[wheel]; this.had[wheel] = true;
    const ax = l[o], az = l[o + 1], a0 = l[o + 2]; l[o] = x; l[o + 1] = z; l[o + 2] = along;
    if (!had) return; const len = Math.hypot(x - ax, z - az); if (len < 0.004 || len > 4) return;
    const g = this.r.g, p = this.stamp.use(); g.blend('max');
    p.f('uAB', ax, az, x, z).f('uShape', halfWidth, a0, thrown > 0.02 ? 6 : 2, 0).f('uMark', Math.min(1, groove), Math.min(1, wiped), Math.min(1, cleared), Math.min(1, thrown));
    g.drawEmpty(6, 4);
  }
  /** a wheel has left the ground: the next mark starts a new piece */
  lift(wheel: number) { this.had[wheel] = false; }
  end() { this.r.g.blend('none'); }

  draw(c: VeilContext) {
    if (!this.asDecal || this.fresh) return;
    const p = this.decal.use(); c.bind(p); this.bind(p); p.f('uLook', ...this.look); c.g.blend('premultiplied'); c.g.full(p);
  }
}
