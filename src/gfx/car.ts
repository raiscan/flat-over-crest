import { CAR_SPEC, isDragster, TYRES, type Ground, type Livery, type CarId, type CoDriverId, type CarPose, type PlaceId, type Quat, type SceneFrame, type Settings, type SimEvent, type VehicleState } from '../contracts.ts';
import { knockSpeed } from '../shared/monster-impact.ts';
import { monsterFrame } from '../shared/monsters.ts';
import { steering } from './monsters/rig.ts';
import type { Body } from './monsters/body.ts';
import { bodyFor } from './monsters/rack.ts';
import { vehicleState } from '../shared/pose.ts';
import { hold } from './arms.ts';
import { CarModel, KIND, MAX_MATERIALS, type Part } from './carmodel.ts';
import { quad } from '../shared/quads.ts';
import { special } from '../shared/shed.ts';
import { paired } from './fx/tyres.ts';
import type { Program, Tex } from './gl.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';
import { PROBE_GLSL } from './reflect.ts';
import { LAMP_VIEW } from './lamps.ts';
import { Popup } from './popup.ts';
import { REAR_VIEW } from './rear.ts';
import type { OldPlace } from '../stage/places.ts';
import { lateLook } from './place/index.ts';
import type { Drawable, Renderer } from './renderer.ts';
import { SKY_GLSL } from './sky.ts';
import { sphereVisible } from './frame.ts';
import { RIBBON_FRAGMENT, RIBBON_LIGHT, Ribbons } from './ribbons.ts';
import { skin } from './people/wardrobe.ts';
import { People } from './people/index.ts';
import { BEND } from './people/surface.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';
import { Cargo } from './cargo.ts';
import { MOST_DOTS } from './dots.ts';
import { Tow, type Pose } from './tow.ts';
import { actOf, type Act, type Moment } from './shed/index.ts';
import { redPlaces, TRIP_GLSL, TRIPS, tripPlaces, tripRolls, tripSays } from './trip.ts';
import { FROM_VERTEX, VEIL_GLSL, type Veil, type VeilContext } from './veil.ts';

type V = [number, number, number];
const qmul = (a: ArrayLike<number>, b: ArrayLike<number>, q: Quat = [0,0,0,1]): Quat => {
  q[0] = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1];
  q[1] = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0];
  q[2] = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3];
  q[3] = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2];
  return q;
};
const qaxis = (x: number, y: number, z: number, a: number): Quat => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const qturn = (q: ArrayLike<number>, v: ArrayLike<number>, out: V = [0,0,0]): V => {
  const x = q[0], y = q[1], z = q[2], w = q[3], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  out[0] = v[0] + w * tx + y * tz - z * ty; out[1] = v[1] + w * ty + z * tx - x * tz; out[2] = v[2] + w * tz + x * ty - y * tx;
  return out;
};

const ROWS = 64, WHEEL_COPIES = 6;
/** parts of the car that can come loose, and how they hang: hinge point (car space), axis, how far they swing */
const LOOSE: Record<string, { axis: V; swing: number; drop: number }> = {
  bonnet: { axis: [1, 0, 0], swing: 0.10, drop: 0 }, bootlid: { axis: [1, 0, 0], swing: 0.12, drop: 0 }, bumper_F: { axis: [0, 0, 1], swing: 0.09, drop: 0.05 }, bumper_R: { axis: [0, 0, 1], swing: 0.10, drop: 0.06 },
  /* doors stand a little open, never into the car */ door_FL: { axis: [0, 1, 0], swing: -0.045, drop: 0.01 }, door_FR: { axis: [0, 1, 0], swing: 0.045, drop: 0.01 }, door_RL: { axis: [0, 1, 0], swing: -0.045, drop: 0.01 }, door_RR: { axis: [0, 1, 0], swing: 0.045, drop: 0.01 }, wing: { axis: [0, 0, 1], swing: 0.12, drop: 0.02 }, mirror_L: { axis: [0, 0, 1], swing: 0.5, drop: 0.02 }, mirror_R: { axis: [0, 0, 1], swing: -0.5, drop: 0.02 },
};

/** where a part is that has come loose, `much` from 0 (firm) to a little over 1 (rattling) */
export function hangs(name: string, turn: ArrayLike<number>, at: V, much: number, m: { doors: CarModel['doors']; lids: CarModel['lids'] }): { q: Quat; at: V } {
  const L = LOOSE[name], lid = m.lids.get(name), swing = lid?.gate ? -0.1 : lid && name === 'bootlid' ? Math.min(L.swing, 0.08 / (lid.hi[2] - lid.lo[2])) : L.swing, R = qaxis(...L.axis, swing * much), o = m.doors.get(name)?.pivot ?? lid?.pivot ?? at, d = qturn(R, [at[0] - o[0], at[1] - o[1], at[2] - o[2]]);
  return { q: qmul(R, turn), at: [d[0] + o[0], d[1] + o[1] - L.drop * Math.min(1, much), d[2] + o[2]] };
}

/** the moving state of one car on screen: a table of where every part is now and was in the last picture */
class Rig {
  private firstBone = Infinity;
  private rotation: Quat = [0,0,0,1]; private offset: V = [0,0,0];
  table: Tex; private data = new Float32Array(5 * ROWS * 4); pos: V = [0, 0, 0]; was: V = [0, 0, 0]; quat: Quat = [0, 0, 0, 1]; private fresh = true; blur = [0, 0, 0, 0];
  constructor(private r: Renderer) { this.table = r.g.texture({ width: 5, height: ROWS, format: 'rgba32f', filter: 'nearest', name: 'car parts' }); }
  restart() { this.fresh = true; }
  /** `local` gives each part its own turn and shift in the car's frame, or null to hide it */
  set(parts: Part[], pos: V, quat: Quat, local: (p: Part, i: number) => { q: Quat; at: V; stretch?: number; hidden?: boolean } | null, firstBone = Infinity) {
    if (parts.length > this.table.height) {
      const g = this.r.g;
      g.freeTexture(this.table);
      this.table = g.texture({ width: 5, height: Math.max(128, parts.length), format: 'rgba32f', filter: 'nearest', name: 'car parts' });
      const kept = this.data; this.data = new Float32Array(5 * this.table.height * 4); this.data.set(kept);
    }
    const d = this.data; this.was = this.fresh ? [...pos] : this.pos; this.pos = [...pos]; this.quat = quat;
    // The close drawing may insert extra parts just before the crew. Start the
    // moved rows afresh, keeping the motion of the body and wheels.
    const moved = this.firstBone === firstBone ? Infinity : Math.min(this.firstBone, firstBone);
    this.firstBone = firstBone;
    parts.forEach((p, i) => {
      const o = i * 20, l = local(p, i); for (let k = 0; k < 8; k++) d[o + 8 + k] = d[o + k];
      if (!l) d[o + 7] = 0; else { const q = qmul(quat, l.q, this.rotation), a = qturn(quat, l.at, this.offset); d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[3]; d[o + 4] = a[0]; d[o + 5] = a[1]; d[o + 6] = a[2]; d[o + 7] = l.hidden ? 0 : 1; }
      const first = this.fresh || i >= moved || !d[o + 15] && (!l?.hidden || !d[o + 19]);
      if (first) for (let k = 0; k < 8; k++) d[o + 8 + k] = d[o + k];
      // A drawn part needs its rest position. A bone has no mesh and can keep last frame's length here.
      d[o + 16] = i < firstBone ? p.at[0] : first ? l?.stretch ?? 1 : d[o + 19];
      d[o + 17] = p.at[1]; d[o + 18] = p.at[2]; d[o + 19] = l?.stretch ?? 0;
    });
    this.fresh = false;
  }
  point(i: number, out: V) { for (let k = 0; k < 3; k++) out[k] = this.pos[k] + this.data[i * 20 + 4 + k]; }
  joint(i: number, out: V, q: Quat) {
    const o = 20 * i;
    if (!this.data[o + 7]) return false;
    this.point(i, out);
    for (let k = 0; k < 4; k++) q[k] = this.data[o + k];
    return true;
  }
  /** Take a copy before the next picture changes it. */
  still(i: number) {
    const o = 20*i, d = this.data;
    return d[o+7] ? { rotation: [d[o],d[o+1],d[o+2],d[o+3]] as Quat, translation: [d[o+4],d[o+5],d[o+6]] as V } : null;
  }
  /** last picture's turn of a part, overwritten: for wheels, whose own spinning is blurred separately */
  before(i: number, q?: Quat) {
    const o = i * 20;
    if (q) this.data.set(q, o + 8);
    else this.data.copyWithin(o + 8, o, o + 4); // The walking beam's other wheel has its own steering angle.
  }
  /** Cull a whole limb only when the same edge of the picture excludes both ends and the bend. */
  outside(joints: Float32Array, radii: number[]) {
    const v = this.r.view, p = v.planes, x = this.pos[0]-v.pos[0], y = this.pos[1]-v.pos[1], z = this.pos[2]-v.pos[2];
    edge: for (let i = 0; i < 4 * v.planeCount; i += 4) {
      for (let j = 0; j < radii.length; j += 2) {
        const k = 20 * joints[4 * radii[j] + 3] + 4;
        if (p[i]*(x+this.data[k]) + p[i+1]*(y+this.data[k+1]) + p[i+2]*(z+this.data[k+2]) + p[i+3] >= -radii[j+1]) continue edge;
      }
      return true;
    }
    return false;
  }
  wind = 0;
  visible(row: number) { return this.data[row * 20 + 7] > 0; }
  send() { this.r.g.upload(this.table, this.data); }
}

const COMMON_CAR = `
uniform sampler2D uParts; uniform vec4 uAt, uWas, uBlur, uBodyQuat; uniform vec4 uMat[${MAX_MATERIALS * 2}]; uniform vec4 uDirt, uDirtCol, uDent[12]; uniform vec4 uGlow[3], uDots[${MOST_DOTS}]; uniform int uDotN;
uniform vec4 uTyre; uniform vec2 uTyreBack; // 0 gravel, 1 road, 2 snow, 3 bike road, 4 bike road with grooves in the mesh; how far out the tread lies, half its width; wears a ring in the colour of its kind. The size of the back wheels
#define KIND_PAINT ${KIND.paint}
#define KIND_TYRE ${KIND.tyre}
#define KIND_INSIDE ${KIND.inside}
#define KIND_RIM ${KIND.rim}
#define KIND_MESH ${KIND.mesh}
#define KIND_DISC ${KIND.disc}
#define KIND_CLOTH ${KIND.cloth}
#define KIND_DIAL ${KIND.dial}
#define KIND_FIRE ${KIND.fire}
#define KIND_MIRROR ${KIND.mirror}
vec4 part(int p, int k) { return texelFetch(uParts, ivec2(k, p), 0); }
/** mud close to, 0 to 1: crumbs of eight millimetres and of three */ float crumbs(vec3 p) { return 0.5 + (vnoise3(p * 120.0) * 0.72 + vnoise3(p.zxy * 290.0 + 3.0) * 0.28 - 0.5) * 1.28; }
vec4 qmul(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
`;
const VERTEX_HEAD = `layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 4) in vec4 aColor; layout(location = 5) in uvec4 aExtra;
/** knocks: each pushes the metal along a direction inside a ball around the point that was hit */
vec4 dented(vec3 p, inout vec3 n) {
  vec3 sum = vec3(0.0); float hurt = 0.0;
  for (int i = 0; i < 6; i++) { vec4 a = uDent[i * 2], b = uDent[i * 2 + 1]; if (b.w <= 0.0) break; vec3 v = p - a.xyz; float r = length(v) / a.w; if (r >= 1.0) continue;
    float f = sq(1.0 - r * r), wrinkle = 0.7 + 0.6 * vnoise3(p * 13.0 + float(i) * 7.0); vec3 grad = -4.0 * (1.0 - r * r) * v / (a.w * a.w); sum += b.xyz * b.w * f * wrinkle; n -= grad * dot(b.xyz, n) * b.w * wrinkle; n += (vec3(vnoise3(p * 21.0 + 3.0), vnoise3(p * 21.0 + 9.0), vnoise3(p * 21.0 + 17.0)) - 0.5) * f * min(1.0, b.w * 9.0); hurt += f * min(1.0, b.w * 8.0); }
  n = normalize(n); return vec4(sum, hurt);
}`;
const DROPS = `
uniform vec4 uWiper[6], uWipeT; // per blade: pivot + reach; axis + sweep; direction at rest + inner end. Seconds since they set off, for one stroke there and back, between two starts; how many
/** drops of water on glass (car space, n = which way the pane faces): how thick, 0..1, and which way the surface leans there. creep = how far the big ones have been blown up the pane, metres */
float dropAt(vec3 P, vec3 n, float wetness, float creep, out vec2 lean) {
  lean = vec2(0.0); if (wetness < 0.01) return 0.0; float bead = 0.0;
  // one fixed frame for each pane: measured along a normal that turns with the curve of the glass the pattern would be smeared into streaks
  vec3 a = abs(n.x) > 0.74 ? vec3(sign(n.x), 0.0, 0.0) : n.z < 0.0 && uWipeT.w > 0.5 ? normalize(vec3(0.0, uWiper[1].yz)) : normalize(vec3(0.0, 0.75, n.z < 0.0 ? -0.66 : 0.66)), side = normalize(cross(vec3(0.0, 1.0, 0.0), a)); vec2 st = vec2(dot(P, side), dot(P, cross(a, side)));
  for (int k = 0; k < 3; k++) { float cell = k == 0 ? 0.0165 : k == 1 ? 0.0088 : 0.0047, col = floor(st.x / cell); vec2 c = st / cell; if (k == 0) c.y -= creep / cell * (0.35 + 0.9 * hash21(vec2(col, 3.0)));
    vec2 id = floor(c), r = hash22(id + float(k) * 37.0); if (r.x > wetness * (k == 0 ? 0.22 : k == 1 ? 0.36 : 0.5)) continue; float s = fract(r.x * 91.7 + r.y * 13.1);
    vec2 v = (fract(c) - 0.5 - (r.yx - 0.5) * 0.4) / (0.13 + 0.17 * s * s); v.x += v.y * v.y * 0.12 * (r.y - 0.5); if (k == 0) v.y *= 0.72; float d = dot(v, v); if (d < 1.0 && 1.0 - d > bead) { bead = 1.0 - d; lean = v; } }
  return bead; }
/** seconds since a blade last passed over this place; 99 where none reaches */
float wiped(vec3 P) {
  float age = 99.0; for (int i = 0; i < int(uWipeT.w); i++) { vec4 a = uWiper[i * 3], b = uWiper[i * 3 + 1], c = uWiper[i * 3 + 2]; vec3 v = P - a.xyz; v -= b.xyz * dot(v, b.xyz); float r = length(v); if (r < c.w || r > a.w) continue;
    float turn = atan(dot(cross(c.xyz, v), b.xyz), dot(c.xyz, v)) / b.w; if (turn < 0.0 || turn > 1.0) continue;
    float up = acos(1.0 - 2.0 * turn) / 6.2831853 * uWipeT.y, down = uWipeT.y - up, t = uWipeT.x; age = min(age, t >= down ? t - down : t >= up ? t - up : t + uWipeT.z - down); }
  return age; }
/** how wet the pane is here: swept clear by the blades, then filling again */
float paneWet(vec3 P, bool window, float wet) { if (!window) return wet * 0.6; float age = wiped(P); return age > 90.0 ? wet : wet * 0.85 * smoothstep(0.0, 2.6, age); }
`;
/** creases of a racing suit, metres high: folds that run round arms and body, small ones between them, and places where it is pulled tight */
const CLOTH = `
float creases(vec3 p) { vec3 q = p + (vec3(vnoise3(p * 9.0), vnoise3(p * 9.0 + 7.0), vnoise3(p * 9.0 + 13.0)) - 0.5) * 0.07; float a = 1.0 - abs(2.0 * vnoise3(q * vec3(10.0, 27.0, 27.0)) - 1.0), b = 1.0 - abs(2.0 * vnoise3(q * vec3(25.0, 63.0, 63.0) + 3.0) - 1.0); return (a * a * 0.0085 + b * b * 0.0026) * (0.3 + 0.7 * smoothstep(0.30, 0.62, vnoise3(p * 6.0 + 21.0))); }
/** tilts a normal by a height known only as a number per pixel, whichever way the part it belongs to is turned */
vec3 dent(vec3 n, vec3 rel, float h) { vec3 dx = dFdx(rel), dy = dFdy(rel), a = cross(dy, n), b = cross(n, dx); float d = dot(dx, a); return normalize(abs(d) * n - sign(d) * (dFdx(h) * a + dFdy(h) * b) + n * 1e-12); }`;
/**
 * The other tyres (a piece of the surface below): w = place in the wheel's own frame, x across. Road: smooth, three grooves round it and slanted ones to the edge. Snow: the
 * blocks of the gravel tyre, cut into slices, with steel studs. The ring on the side wall has the colour the set-up page gives this kind of tyre.
 */
const TREAD = `{
  vec3 hub = part(int(vWhat.x), 4).xyz, w = vRest - hub; vec2 size = hub.z > 0.0 ? uTyreBack : uTyre.yz; float r = length(w.yz), px = length(fwidth(w)), x = w.x / size.y, a = abs(x), turn = atan(w.y, w.z) * size.x, under = size.x - r;
  if (uTyre.w > 1.5) {
    // On the wide tyres the blocks are in the mesh. Add the tiny ribs and mould marks between them and the bead.
    float rib = abs(fract(26.0 * r) - 0.5), fine = 1.0 - smoothstep(0.004, 0.016, px);
    float mark = smoothstep(0.925, 0.98, a) * (1.0 - smoothstep(0.574, 0.6, r)) * fine;
    float lip = (1.0 - smoothstep(0.025, 0.1 + px * 20.0, rib)) * mark;
    float cut = max(lip, mark * step(0.52, r) * smoothstep(0.6, 1.0, cos(turn / size.x * 160.0 + r * 19.0)));
    float wear = smoothstep(-0.022, 0.0, -under);
    s.albedo *= 0.96 + 0.42 * cut + 0.34 * wear + (vnoise3(w * 85.0) - 0.5) * fine * 0.46;
    n = normalize(mix(n, dent(n, s.rel, 0.0017 * cut), fine)); s.rough -= wear * 0.13;
  } else if (uTyre.w > 0.5 && a > 0.55) { float ring = smoothstep(0.0055 + px, 0.0055 - px * 0.5, abs(under - 0.047)); vec3 tone = uTyre.x < 0.5 ? vec3(0.80, 0.20, 0.012) : uTyre.x < 1.5 ? vec3(0.74, 0.72, 0.66) : vec3(0.07, 0.40, 0.92);
    s.albedo = mix(s.albedo, tone * (0.86 + 0.28 * vnoise3(w * 160.0)), ring * 0.94); s.rough = mix(s.rough, 0.62, ring); }
  float near = 1.0 - smoothstep(0.004, 0.011, px);
  if (uTyre.x > 2.5) {
    /* Rubber polished by the road, right round the crown of a motorbike tyre. Leave the writing on the walls. */
    float top = 1.0 - smoothstep(0.75, 0.95, a), polish = top * (1.0 - smoothstep(0.025, 0.055, under));
    s.albedo = mix(s.albedo, vec3(0.012, 0.013, 0.014) * (0.86 + 0.28 * vnoise3(w * 80.0)), polish);
    s.rough = mix(s.rough, 0.52 + 0.22 * a, polish);
    if (uTyre.x < 3.5) {
      /* The six drawn on road tyres have no open grooves. Sweep the water off to either side. */
      float pitch = size.x * 6.2831853 / 14.0, q = turn / pitch + sign(x) * 0.25 + a * (2.6 - a) * size.y / pitch;
      float cut = (1.0 - smoothstep(0.002, 0.005 + px, abs(fract(q) - 0.5) * pitch)) * smoothstep(0.06, 0.2, a) * polish * near;
      n = dent(n, s.rel, -0.002 * cut); s.albedo *= 1.0 - 0.9 * cut; s.ao *= 1.0 - 0.6 * cut;
    }
  } else if (uTyre.x > 0.5 && uTyre.x < 1.5 && under < 0.022) {
    n = s.geo; s.albedo = vec3(0.021, 0.021, 0.022) * (0.86 + 0.28 * vnoise3(w * 55.0)); s.rough = 0.66; s.ao = 0.88;
    float b = a * size.y, lane = min(abs(b - size.y * 0.33), b), hoop = smoothstep(0.0036 + px, 0.0036 - px * 0.5, lane), pitch = size.x * 6.2831853 / 34.0; /* a whole number of cuts, or the last one meets the first askew */
    float q = turn + sign(x) * pitch * 0.5 + (b - size.y * 0.33) * 0.55, cut = smoothstep(0.0024 + px, 0.0024 - px * 0.5, abs(fract(q / pitch) - 0.5) * pitch) * smoothstep(0.36, 0.42, a) * smoothstep(1.02, 0.86, a), groove = max(hoop, cut * 0.9);
    n = mix(n, dent(n, s.rel, -0.0022 * groove), near); s.albedo *= 1.0 - 0.72 * groove; s.ao *= 1.0 - 0.6 * groove;
  } else if (uTyre.x > 1.5 && under < 0.0068) {
    float slice = smoothstep(0.0010 + px, 0.0010 - px * 0.5, abs(fract((turn + 0.004 * sin(w.x * 260.0)) / 0.0085) - 0.5) * 0.0085) * near; s.albedo = s.albedo * (1.0 - 0.55 * slice) + 0.004;
    vec2 cell = vec2(size.x * 6.2831853 / 52.0, size.y / 3.0), c = vec2(turn, w.x) / cell + vec2(0.0, 0.5 * mod(floor(turn / cell.x), 2.0)), id = floor(c); vec2 h = hash22(id + 11.0) - 0.5, d = (fract(c) - 0.5 - h * vec2(0.45, 0.4)) * cell; float o = length(d);
    float foot = smoothstep(0.0066 + px, 0.0066 - px * 0.5, o) * step(a, 0.84), pin = smoothstep(0.0036 + px, 0.0036 - px * 0.5, o) * step(a, 0.84);
    s.albedo = mix(s.albedo, vec3(0.012), foot * 0.8); s.albedo = mix(s.albedo, vec3(0.74, 0.75, 0.77), pin); s.rough = mix(s.rough, 0.34, pin); metal = max(metal, pin); n = normalize(mix(n, dent(n, s.rel, 0.0016 * pin), near));
  }
}`;
const PLACE_VERTEX = `
    int pt = int(aExtra.x); vec4 q = part(pt, 0), at = part(pt, 1), q0 = part(pt, 2), at0 = part(pt, 3), mount = part(pt, 4); vec3 rest = mount.xyz, v = aPosition, n = aNormal; float hurt = 0.0;
    if (mount.w > 0.0) { v.y *= mount.w; n.y /= mount.w; } // a link between two moving points
    if (uTyre.x == 1.0 && aExtra.w > 0u) { /* a road tyre: the grooves between the blocks are filled (carmodel.ts, outline) */ vec2 o = normalize(v.yz); v.yz += o * float(aExtra.z) * 1e-4; n = normalize(vec3(sign(v.x) * (float(aExtra.w) - 1.0) / 254.0, o)); }
    if (uDent[1].w > 0.0 && uBlur.w < 0.5) { vec4 d = dented(v + rest, n); v += d.xyz; hurt = d.w; }
    if (uBlur.w > 0.5) { // a turning wheel: several copies along the way it turns while the shutter is open, each keeping its share of the pixels
      float a = (float(gl_InstanceID) + fract(uTime.z * 0.6180340)) / uBlur.y - 0.5; /* elsewhere in every picture, or the steps between the copies stay visible as teeth */ int w = pt - int(uBlur.z); if (w > 3) w -= 2; q = qmul(q, vec4(sin(0.5 * a * part(uGlow[2], w)), 0.0, 0.0, cos(0.5 * a * part(uGlow[2], w)))); }
    if (mount.w < 0.0) { // Wide tyres, rig.ts. The bottom remains the bottom as each copy turns.
      float grow = (floor(-mount.w) - 1.0) * 0.0001, load = fract(-mount.w) * 0.125;
      vec3 up = qinv(q, qrot(uBodyQuat, vec3(0.0, 1.0, 0.0)));
      float d = length(v.yz), wall = smoothstep(0.34, 0.53, d);
      v.yz *= 1.0 + grow * wall / max(0.01, d);
      float h = rest.y + grow + dot(up, v) - load;
      float swell = load * wall * (1.0 - smoothstep(0.07, 0.32, h));
      float crease = cos((up.y * v.z - up.z * v.y) * 36.0 + d * 11.0);
      v.x += sign(v.x) * swell * (0.134 + 0.046 * crease);
      v -= up * min(h, 0.0); n = mix(n, -up, 1.0 - smoothstep(-0.016, 0.011, h));
    }
    if (at.w < 0.5) { rel = vec3(0.0, 0.0, 0.0); prevRel = rel; normal = vec3(0.0, 1.0, 0.0); }
    else { rel = uAt.xyz + at.xyz + qrot(q, v); prevRel = uWas.xyz + at0.xyz + qrot(q0, v); normal = qrot(q, n); }`;

const GHOST = `    if (uLook.x > 0.0) { /* the ghost: a pale shape with a bright outline, always a little brighter than the place it drives through (uDirtCol.w = middle grey there) */
      float edge = pow(1.0 - abs(dot(normalize(s.rel), s.geo)), 1.8); if (ign(gl_FragCoord.xy + 19.0) > uLook.x * mix(0.42, 1.0, edge)) discard;
      float want = uDirtCol.w * mix(0.9, 5.0, edge) / 64.0, whole = clamp(ceil(want * 512.0), 1.0, 400.0) / 512.0; s.model = MODEL_GLOW; s.param = whole; s.albedo = mix(vec3(0.42, 0.72, 1.0), vec3(0.80, 0.95, 1.0), edge) * want / whole; s.normal = s.geo; s.rough = 0.9; return; }
`;
const SOLID = {
  name: 'car', varyings: ['vec2 vUV', 'vec4 vCol', 'vec3 vRest', 'float vHurt', 'flat uvec2 vWhat', 'flat float vCopy'], twoSided: true, common: COMMON_CAR,
  vertexHead: `${VERTEX_HEAD}
#ifdef PASS_SHADOW
${BEND}
#endif`,
  vertex: `
#ifdef PASS_SHADOW
    if (uBlur.w < 0.0) { float squeeze; rel = uAt.xyz + bend(0, uTime.x, normal, squeeze); vCopy = 0.0; return; }
#endif
    ${PLACE_VERTEX}
    vUV = aUv; vCol = aColor; vRest = aPosition + rest; vHurt = hurt; vWhat = aExtra.xy; vCopy = float(gl_InstanceID);`,
  surfaceHead: `${CLOTH}
uniform sampler2D uLivery, uFine; uniform highp sampler2DArray uCols, uBumps; uniform vec3 uLook; // ghost opacity (0 = solid), has fine bumps, snow${TRIP_GLSL}
vec3 bumpBy(vec3 n, vec3 rel, vec2 uv, vec2 t, float strength) { vec3 dx = dFdx(rel), dy = dFdy(rel); vec2 ux = dFdx(uv), uy = dFdy(uv); vec3 a = cross(dy, n), b = cross(n, dx), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14)); return normalize(T * k * t.x * strength - B * k * t.y * strength + n * sqrt(max(0.05, 1.0 - dot(t, t)))); }`,
  surface: `
    if (uBlur.w > 0.5 && uBlur.y > 1.5 && int(floor(ign(gl_FragCoord.xy + 3.0) * uBlur.y)) != int(vCopy)) discard;
${GHOST}
    vec2 gx = dFdx(vUV), gy = dFdy(vUV); int m = int(vWhat.y & 127u) * 2; vec4 a = uMat[m], b = uMat[m + 1]; int kind = int(b.z + 0.5), layer = int(b.w); vec3 n = s.geo; float metal = b.x, coat = b.y, clean = 1.0, dial = 0.0; bool print = kind == KIND_DIAL; if (print) { kind = KIND_INSIDE; dial = uGlow[1].w; }
    s.albedo = a.rgb; s.rough = a.a; s.ao = print ? max(vCol.r, 0.55) : vCol.r; // under the hub of a needle it is pitch dark, and from there dark wedges would run across the figures
    // A hot gas, even in daylight. A solid knot in the plume must not take a shadow or a coat of mud.
    if (kind == KIND_FIRE) { s.model = MODEL_GLOW; s.param = 0.96; s.normal = n; return; }
    if (kind == KIND_PAINT && !s.front) { kind = KIND_INSIDE; layer = -1; metal = 0.0; coat = 0.0; s.albedo = vec3(0.040, 0.042, 0.045) * (0.8 + 0.4 * vnoise3(vRest * 60.0)); s.rough = 0.8; } /* the sheet metal seen from the seats */
    if (layer >= 0) { vec4 c = texture(uCols, vec3(vUV, float(layer))), t = texture(uBumps, vec3(vUV, float(layer))); if (kind == KIND_MESH && c.a < 0.35 + 0.3 * ign(gl_FragCoord.xy + 7.0)) discard; if (print && uTripInk[2].w != 0.0 && layer == int(uTripInk[3].w)) c.rgb = uTripInk[2].w > 0.0 ? tripped(vUV, c.rgb, max(length(gx), length(gy))) : rolled(vUV, c.rgb, float(layer), gx, gy); if (print && uRed[0].x > 0.0 && layer == int(uRed[0].w)) c.rgb = reddened(vUV, c.rgb, gx, gy); s.albedo *= c.rgb; s.rough = clamp(s.rough * t.b, 0.12, 1.0); n = bumpBy(n, s.rel, vUV, t.rg * 2.0 - 1.0, kind == KIND_INSIDE ? 0.45 : 1.0); if (kind == KIND_INSIDE) s.rough = max(s.rough, 0.5); }
    if (kind == KIND_TYRE && uTyre.x + uTyre.w > 0.0) ${TREAD}
    if (kind == KIND_CLOTH) { float h = creases(vRest), px = length(fwidth(vRest)), weave = (vnoise3(vRest * 1300.0) - 0.5) * (1.0 - smoothstep(0.0003, 0.0009, px)); n = dent(n, s.rel, h + weave * 0.00012); float f = saturate(h * 125.0); s.albedo = (mix(s.albedo, vec3(luma(s.albedo)), 0.30) * 0.85 + 0.005) * (0.74 + 0.34 * f) * (1.0 + weave * 0.35); s.ao *= 0.80 + 0.20 * f; s.rough = 0.92; }
    // Moulded optics have a face even when the lamps are off. Pitch in metres so a
    // little bike lamp and a whole bank on a rally car catch the same broken highlights.
    vec2 lens = vRest.xy;
    if (kind >= ${KIND.head} && kind <= ${KIND.indicator}) {
      // The repeaters on the wings face across the car.
      vec3 facing = abs(qinv(uBodyQuat, s.geo));
      if (facing.x > facing.z) lens.x = vRest.z;
      bool white = kind == ${KIND.head} || kind == ${KIND.drive};
      vec2 pitch = white ? vec2(.011,.024) : vec2(.0125);
      vec2 q = lens / pitch;
      float near = 1.0 - smoothstep(.20,.67,max(fwidth(q.x),fwidth(q.y)));
      vec2 facet = 2.0 * fract(q) - 1.0;
      float prism = (1.0 - facet.x * facet.x) * (1.0 - facet.y * facet.y);
      n = dent(n, s.rel, near * prism * (white ? .00043 : .00064));
      float strength = near * (layer >= 0 ? .5 : 1.0);
      s.albedo *= 1.0 + strength * ((white ? .32 : .44) * prism - .18);
      s.rough = mix(s.rough, .25 - .12 * prism, .68 * strength);
    }
    if (kind == KIND_DISC || kind == KIND_RIM) {
      // Circular tool marks in the turned metal. They stay centred on a steering or moving hub.
      vec3 hub = part(int(vWhat.x), 4).xyz;
      float radius = length(vRest.yz - hub.yz);
      float face = smoothstep(.52,.94,abs(qinv(uBodyQuat, n).x));
      float finish = face * (1.0 - smoothstep(.0014,.0048,fwidth(radius)));
      float lathe = sin(1040.0 * radius + .78 * sin(radius * 296.0));
      if (kind == KIND_DISC) {
        s.rough = mix(s.rough, .36 + .085 * lathe, finish);
        s.albedo *= 1.0 + finish * (.095 * lathe - .045);
      } else {
        float polish = finish * metal * smoothstep(.045,.132,radius);
        s.rough = max(.12, s.rough - polish * (.045 + .042 * lathe));
      }
    }
    float chip = 0.0;
    if (kind == KIND_PAINT) { vec4 l = texture(uLivery, vUV); s.albedo = l.rgb * mix(0.80, 1.0, l.a); metal = l.a; s.rough = mix(0.42, 0.20, metal); if (uLook.y > 0.5) { vec2 t = texture(uFine, vUV).rg * 2.0 - 1.0; if (dot(t, t) > 0.0004) n = bumpBy(n, s.rel, vUV, t, 0.8); }
      for (int k = 0; k < uDotN; k++) { float d = distance(vRest, uDots[k].xyz), e = max(length(fwidth(vRest)), 0.002), on = smoothstep(uDots[k].w + e, uDots[k].w - e, d); s.albedo = mix(s.albedo, vec3(0.012), on); metal *= 1.0 - on; }
      /* The old crease in a privateer's door has taken paint off with it. The mark follows that dent, including after collection. */
      if (uAt.w > 0.0) {
        vec3 hit = vRest - uDent[2].xyz;
        float along = hit.z, across = hit.y + along * 0.13;
        if (abs(hit.x) < 0.32 && abs(along) < 0.84 && abs(across) < 0.19) {
          float grit = vnoise(vec2(along * 22.0, across * 190.0)), streak = vnoise(vec2(along * 3.8, across * 54.0));
          float edge = length(vec2(along * 1.24, across * 5.2)), scrape = smoothstep(0.38, 0.68, streak + 0.5 * grit - edge * 0.62);
          float score = 1.0 - smoothstep(0.004, 0.015, abs(across - 0.038 + 0.008 * grit));
          scrape = max(scrape, score * (1.0 - smoothstep(0.44, 0.79, abs(along))));
          s.albedo = mix(s.albedo, mix(vec3(0.08, 0.062, 0.055), vec3(0.61, 0.58, 0.49), grit), scrape);
          coat *= 1.0 - scrape; s.rough = mix(s.rough, 0.72, scrape);
        }
      }
      // stone chips on edges and in crumpled places
      float w = vCol.b * 0.55 + vHurt * 0.8; if (w > 0.25) { float g = vnoise3(vRest * 95.0) * 0.6 + vnoise3(vRest * 230.0) * 0.4; chip = smoothstep(1.02 - w * 0.62, 1.06 - w * 0.62, g); if (metal < 0.5) { s.albedo = mix(s.albedo, vec3(0.20, 0.19, 0.18), chip * 0.85); coat *= 1.0 - chip; } } }
    // ---- dirt: thrown up low down and behind the wheels first, then everywhere
    vec3 P = vRest; float g = vCol.g, inside = vWhat.y >= 128u || kind == KIND_INSIDE || kind == KIND_CLOTH || kind == KIND_MIRROR /* somebody wipes them */ ? 1.0 : 0.0, mud = 0.0, dust = 0.0;
    vec2 dirt = uDirt.xy * (kind == KIND_PAINT ? mix(1.0, 0.42, metal) : 1.0); /* little sticks to polished metal: a golden car stays golden */
    if (inside < 0.5 && (dirt.x > 0.001 || dirt.y > 0.001)) {
      /* The noise is a grid of little boxes. A door cuts it slantwise, and what it was cut into looks like crumbs instead of squares. */
      vec3 T = vec3(dot(P, vec3(0.0, -0.8, -0.6)), dot(P, vec3(0.8, 0.36, -0.48)), dot(P, vec3(0.6, -0.48, 0.64)));
      float fine = crumbs(T), big = vnoise3(P * 2.7) * 0.6 + vnoise3(P * 6.9 + 5.0) * 0.4, low = saturate(1.15 - P.y * 1.05);
      float mid = vnoise3(vec3(26.0, 34.0, 13.0) * (P + (big - 0.5) * 0.11 + (fine - 0.5) * 0.014));
      float reach = max(g, low * low * 0.55) + (big - 0.5) * 0.5;
      mud = smoothstep(0.0, 0.16, reach - (1.28 - dirt.x * 1.05) + (mid - 0.5) * 0.36 + (fine - 0.5) * 0.24);
      if (dirt.x > 0.03) { vec3 h = abs(qinv(uBodyQuat, s.geo)); vec2 st = h.y > 0.7 ? P.xz : h.x > 0.6 ? P.zy : P.xy; float speck = 0.0, much = saturate(0.10 + reach * 0.55 + dirt.x * 0.35);
        for (int k = 0; k < 3; k++) { float cell = k == 0 ? 0.061 : k == 1 ? 0.027 : 0.0125; vec2 q = st / cell + float(k) * 7.7, id = floor(q), r = hash22(id + float(k) * 53.0); if (r.x > much * (k == 0 ? 0.5 : 0.8)) continue; vec2 v = (fract(q) - 0.5 - (hash22(id * 1.7 + 5.0) - 0.5) * 0.55) / (0.10 + 0.22 * r.y * r.y); v.y *= h.y > 0.7 ? 1.0 : 0.72; float o = length(v) + (fine - 0.5) * 0.7 + (mid - 0.5) * 0.4; speck = max(speck, smoothstep(1.0, 0.72, o)); }
        mud = max(mud, speck * smoothstep(0.05, 0.35, reach + dirt.x * 0.4)); }
      dust = saturate(dirt.y * (0.35 + 0.9 * reach + 0.25 * n.y)); if (kind == KIND_TYRE) { dust = max(dust, dirt.y * 0.55); mud = max(mud * 0.9, dirt.x * 0.65 * smoothstep(0.35, 0.65, big + (fine - 0.5) * 0.4)); }
      vec3 dry = uDirtCol.rgb * (0.75 + 0.5 * fine) * (0.85 + 0.3 * mid); float wet = saturate(uDirt.z);
      s.albedo = mix(s.albedo, dry * 1.25, dust * 0.62); s.rough = mix(s.rough, 0.85, dust * 0.7); clean *= 1.0 - dust * 0.80; metal *= 1.0 - dust * 0.45;
      s.albedo = mix(s.albedo, dry * mix(1.0, 0.55, wet), mud); s.rough = mix(s.rough, mix(0.92, 0.38, wet), mud); coat *= 1.0 - smoothstep(0.25, 0.5, mud); metal *= 1.0 - mud;
      if (mud > 0.02) { float e = 0.004; vec3 gr = vec3(crumbs(T + vec3(e, 0.0, 0.0)), crumbs(T + vec3(0.0, e, 0.0)), crumbs(T + vec3(0.0, 0.0, e))) - fine; n = normalize(n - gr * 0.5 * mud); }
    }
    if (uLook.z > 0.0 && inside < 0.5) { float up = smoothstep(0.55, 0.95, (qinv(uBodyQuat, n)).y + (vnoise3(P * 9.0) - 0.5) * 0.7 + vCol.g * 0.3); float lie = saturate(uLook.z * (kind == KIND_PAINT ? mix(1.0, 0.45, metal) : 1.0) * (up * 0.7 + vCol.g * 0.9 + vnoise3(P * 23.0) * 0.5) - 0.35) * (kind == KIND_TYRE ? 0.5 : 1.0); s.albedo = mix(s.albedo, vec3(0.84, 0.87, 0.92), lie); s.rough = mix(s.rough, 0.8, lie); coat *= 1.0 - lie; metal *= 1.0 - lie; }
    // ---- drops standing on the paint
    if (uDirt.w > 0.01 && inside < 0.5 && kind == KIND_PAINT && coat > 0.4) { float px = length(fwidth(P)); if (px < 0.004) { vec3 h = qinv(uBodyQuat, n); vec2 st = abs(h.y) > 0.6 ? P.xz : abs(h.x) > 0.6 ? P.zy : P.xy; vec2 push = vec2(0.0); for (int k = 0; k < 2; k++) { float cell = k == 0 ? 0.0085 : 0.0046; vec2 c = st / cell, id = floor(c); vec2 r = hash22(id + float(k) * 71.0); float on = step(1.0 - uDirt.w * 0.75, r.x); vec2 v = (fract(c) - 0.5 - (r - 0.5) * 0.5) / (0.20 + 0.18 * r.y); float d = dot(v, v); if (on > 0.5 && d < 1.0) push += v * sqrt(1.0 - d) * 0.9; } float keep = 1.0 - smoothstep(0.0015, 0.004, px); if (abs(h.y) > 0.6) n = normalize(n + qrot(uBodyQuat, vec3(push.x, 0.0, push.y)) * keep * 0.8); else if (abs(h.x) > 0.6) n = normalize(n + qrot(uBodyQuat, vec3(0.0, push.y, push.x)) * keep * 0.8); else n = normalize(n + qrot(uBodyQuat, vec3(push, 0.0)) * keep * 0.8); } }
    s.normal = n;
    float light = kind >= 2 && kind <= 5 ? part(uGlow[0], kind - 2) * (kind <= 3 ? smoothstep(-0.05, 0.45, qinv(uBodyQuat, normalize(s.rel)).z) : 1.0) /* a head lamp seen from behind is dark plastic */ : kind == 6 || kind == 7 ? part(uGlow[1], kind - 6) : 0.0;
    if (kind == KIND_DISC && uGlow[1].z > 0.02) { s.model = MODEL_GLOW; s.albedo = vec3(1.0, 0.16, 0.02); s.param = uGlow[1].z * 0.05; return; }
    float ink = max(s.albedo.r, max(s.albedo.g, s.albedo.b)); if (dial > 0.0 && ink > 0.10) { /* instruments lit from behind when the lamps are on in the dark: figures and needles, not the black between them */ float want = dial * smoothstep(0.10, 0.17, ink) / 64.0, whole = clamp(ceil(want * 512.0), 1.0, 400.0) / 512.0; s.model = MODEL_GLOW; s.param = whole; s.albedo = min(vec3(1.0), s.albedo * vec3(1.0, 0.78, 0.52) * want / whole); return; }
    if (light > 0.0) { s.model = MODEL_GLOW; float want = min(0.99, light / 64.0) * (1.0 - mud * 0.8); if (kind != 2 && kind != 3) { /* moulded glass: small prisms, and the bulb shining through them */ vec2 q = lens / 0.0125, f = abs(fract(q) - 0.5) * 2.0; float w = saturate(1.5 - length(fwidth(q)) * 1.6), rib = 0.62 + 0.62 * (1.0 - f.x * f.x) * (1.0 - f.y * f.y); float bulb = 0.55 + 0.75 * sq(sin(0.6 - abs(vRest.x) * 26.0)); /* the same left and right */ want *= mix(1.0, rib, w) * bulb; }
      float whole = clamp(ceil(want * 512.0), 1.0, 506.0) / 512.0; s.param = whole; /* the picture keeps steps of 1/512: a dim tail lamp at night would fall to nothing, so the colour carries the rest */
      s.albedo = (kind == 4 || kind == 5 ? vec3(1.0, 0.016, 0.006) : kind == 7 ? vec3(1.0, 0.36, 0.02) : vec3(1.0, 0.90, 0.72)) * min(1.0, want / whole); return; }
    // the lacquer: param holds how clean it is, in the upper half when the base underneath is metal
    if (coat > 0.3) { s.model = MODEL_COAT; clean = clamp(clean * min(coat, 1.0), 0.02, 0.97); s.param = (metal > 0.5 ? 0.5 : 0.0) + clean * 0.49; } else if (kind == KIND_CLOTH) { s.model = MODEL_CLOTH; s.param = 0.3; } else { s.model = MODEL_PLAIN; s.param = max(metal, 0.004); /* never quite 0: that is the ground, and suede is no turf (light.ts) */ }`,
  shadow: `if (uBlur.w > 0.5 && uBlur.y > 1.5 && int(floor(ignStill(gl_FragCoord.xy) * uBlur.y)) != int(vCopy)) discard;`,
};

const GLASS_VERTEX = `${HEAD}#define PASS_G
${FROM_VERTEX}${VEIL_GLSL}${COMMON_CAR}${VERTEX_HEAD}
out vec3 vRel, vNormal, vRest, vPane; out vec2 vUV; out vec4 vCol; flat out uvec2 vWhat;
void main() { vec3 rel, prevRel, normal; ${PLACE_VERTEX} vPane = aNormal.xyz; vRel = rel; vNormal = normal; vRest = aPosition + rest; vUV = aUv; vCol = aColor; vWhat = aExtra.xy; gl_Position = uVP * vec4(rel, 1.0); }`;
const GLASS_FRAGMENT = `${HEAD}${VEIL_GLSL}${COMMON_CAR}${SKY_GLSL}${PROBE_GLSL}${DROPS}
in vec3 vRel, vNormal, vRest, vPane; in vec2 vUV; in vec4 vCol; flat in uvec2 vWhat; layout(location = 0) out vec4 o0; uniform vec4 uPane; // which material is window glass, how far the wind has pushed the drops, seen from inside, rain on the glass
void main() {
  float w = 1.0 / gl_FragCoord.w, front = inFront(gl_FragCoord.xy, w, 0.012); if (front <= 0.0) discard;
  bool window = int(vWhat.y) == int(uPane.x); vec3 V = -normalize(vRel), N = normalize(vNormal); bool back = !gl_FrontFacing; if (back) N = -N; if (window && back && uPane.z < 0.5) discard;
  // drops: small lenses; the light they gather comes from the side they lean to
  vec2 lean; vec3 bent = N; float bead = dropAt(vRest, normalize(vPane), paneWet(vRest, window, uPane.w), uPane.y, lean); if (bead > 0.0) { vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), N)); bent = normalize(N + (side * lean.x + cross(N, side) * lean.y) * 1.1); }
  vec3 S = bead > 0.0 ? bent : N, R = reflect(-V, S); float nv = saturate(dot(S, V)), F = 0.04 + 0.96 * pow(1.0 - nv, 5.0); F = window ? min(1.0, F * 1.9) : F; // two faces of the pane
  vec3 hit = vRel + R * 24.0, c = uProbeOn > 0.5 ? probeAt(hit, R, 24.0, 0.6) : skyAt(R, 1.5); if (uPane.z > 0.5) c *= 0.35;
  vec3 color = c * F; float alpha = window ? 0.24 + 0.10 * (1.0 - vCol.r) : 0.05; alpha = max(alpha, F * 0.8);
  if (uSun.w > 0.0) { vec3 H = normalize(uSun.xyz + V); float nl = dot(S, uSun.xyz); if (nl > 0.0) color += uSunCol.rgb * sunShadow(vRel, N, ign(gl_FragCoord.xy)) * nl * F * ggxD(saturate(dot(S, H)), 0.0003) * 2.0; }
  if (bead > 0.0) { vec3 T = refract(-V, S, 0.75); vec3 lit = uProbeOn > 0.5 ? probeAt(vRel + T * 20.0, T, 20.0, 1.0) : skyAt(T, 2.0); /* the world stands on its head in a drop: ground above, sky below */ color += lit * mix(0.10, 0.46, smoothstep(0.75, -0.75, lean.y)) * smoothstep(0.0, 0.45, bead); alpha = max(alpha, 0.55 * smoothstep(0.0, 0.4, bead)); }
  // a film of dust and dried splashes
  float big = vnoise3(vRest * 3.0), fine = vnoise3(vRest * 60.0), film = saturate(uDirt.y * (0.25 + 0.5 * big) * 0.55 + (window ? 0.0 : uDirt.x * 0.25) + uDirt.x * smoothstep(0.62, 0.9, fine * 0.6 + big * 0.4 + vCol.g * 0.25) * 0.8); if (uPane.z > 0.5) film *= 0.5; if (window && wiped(vRest) < 90.0) film *= 0.3;
  if (film > 0.004) { vec3 E = shIrradiance(N) * openness(vRel + uCam.xyz).r; if (uSun.w > 0.0) E += uSunCol.rgb * sunShadow(vRel, N, 0.5) * saturate(abs(dot(N, uSun.xyz))) / PI; color = mix(color, uDirtCol.rgb * 1.3 * E, film); alpha = mix(alpha, 1.0, film * 0.92); }
  float glow = !window ? uGlow[0].x * smoothstep(0.2, 0.0, vRest.z + 1.5) * smoothstep(-0.05, 0.45, qinv(uBodyQuat, -V).z) * 0.02 : 0.0; /* the lamp's cover shines for those in front of the car, not for its driver */ color += vec3(1.0, 0.92, 0.78) * glow;
  vec3 T2 = fogThrough(fogDepth(vRel)), d = -V; color = color * T2 + (fogAmbient(d) + fogSun(d)) * (1.0 - T2) * alpha; o0 = vec4(color, alpha) * front;
}`;

/** drops on the panes one looks through from the seats move with the car, not with the land behind them */
const DROPS_VERTEX = GLASS_VERTEX.replace('out vec3 vRel,', 'out vec4 vNow, vBefore; out vec3 vRel,').replace('gl_Position = uVP * vec4(rel, 1.0); }', 'gl_Position = uVP * vec4(rel, 1.0); vNow = uVPn * vec4(rel, 1.0); vBefore = uPrevVPn * vec4(prevRel, 1.0); }');
const DROPS_FRAGMENT = `${HEAD}${VEIL_GLSL}${COMMON_CAR}${DROPS}
in vec4 vNow, vBefore; in vec3 vRel, vNormal, vRest, vPane; in vec2 vUV; in vec4 vCol; flat in uvec2 vWhat; layout(location = 0) out vec2 o0; uniform vec4 uPane;
void main() { if (int(vWhat.y) != int(uPane.x) || inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 0.012) < 0.5) discard; vec2 lean; if (dropAt(vRest, normalize(vPane), paneWet(vRest, true, uPane.w), uPane.y, lean) < 0.04) discard; o0 = (vNow.xy / vNow.w - vBefore.xy / vBefore.w) * 0.5; }`;

/** colour of what the wheels throw up, linear */
const DIRT: Record<OldPlace, V> = { glen: [0.105, 0.078, 0.052], jarvi: [0.17, 0.135, 0.095], fjell: [0.80, 0.84, 0.90], col: [0.12, 0.112, 0.10], terra: [0.33, 0.135, 0.058] };

/** The player's car (and the ghost): poses, paint, dirt, damage, lamps. */
export class Car implements Drawable {
  model: CarModel | null = null; private ghostModel: CarModel | null = null; private rig: Rig; private ghostRig: Rig; private ghostOn: CarModel | null = null; private shown = false; private inside = false; /** all of it is drawn the way the ghost is, without a shadow (see RivalFrame.ghost) */ faint = false; private prog: SurfacePrograms; private glassP: Program; private dropsP: Program; readonly glass: Veil;
  private shell?: Body;
  private want: CarId = 'vesper'; private reader?: CoDriverId; private coDriver: CoDriverId = 'rory'; private painted = ''; private loading: Promise<void> | null = null; private livery = (id: CarId): Livery => ({ ...CAR_SPEC[id].works, number: 21, wrap: 'none' }); private metal = 0;
  /** mud, dust, how wet the dirt is, drops of rain on the car */ dirt = [0, 0, 0, 0]; private snow = 0; private dirtColor: V = DIRT.glen; private place: PlaceId = 'glen';
  private dents = new Float32Array(48); private dentCount = 0; /** bruises from before, on the road and in the garage */ private battered = 0; private scraped = false; private readonly still = new Float32Array(48); private loose = new Map<string, number>(); private lampGlow = new Float32Array(12); private heat = 0; /** seconds since the blades set off, for one stroke, between two starts */ private wiping = [99, 1, 1]; private flapSwing = 0; /** doors, 0 shut .. 1 up */ private open = 0; private bodyLean: V = [0, 0, 0]; private lastVel: V = [0, 0, 0]; /** whatever stands on a spring (nodes `wobble_*`): nodding and leaning, radians, and how fast */ private wobble = [0, 0, 0, 0];
  /** what it pulls along on a rope, and the ground that bounces over */ private tow: Tow | null = null; /** what lies loose on it */ private cargo: Cargo | null = null; /** spots on its paint, one for every final won in it; somebody else's has seven */ private dots = 7; ground: Ground | null = null; private learner = false; private alone = false; private bare: readonly string[] | undefined; /** how much of their light the head lamps give */ power = 1;
  /** the lids on two upright exhausts: how far the gas lifts them, 0..1, a bang that is dying away, and a fan behind the radiator */ private lids = [0, 0]; private bang = 0; private fan = 0; /** the wheels in the mouths of two turbos */ private turbo = 0; /** how fast the fans of a fan car turn just now, 0..1: they follow the button in a quarter of a second */ private blow = 0;
  /** an electric car's paint shines: ribbons.ts */ private ribbons: Ribbons;
  /** the displays beside the wheel: for which model, where, and what they say; metres from start to finish, seconds on the road */ private trip = { of: null as CarModel | null, ...tripPlaces(undefined, -1) }; private long = 0; private clock = 0; /** where the rev counter is red without being painted so */ private red = new Float32Array(8);
  readonly people: People; private nearCrew = 0; private behind = false;
  private lodMain = 0; private time = 0; rain = 0; /** 0 gravel, 1 road, 2 snow; wears its ring */ private tyres = [0, 0];

  /** `mine`: this is somebody else's car beside our own. Nobody looks out of it, and it is seen where our own is not: in our paint, our mirrors and the light of our lamps */
  constructor(private r: Renderer, private mine: Car | null = null) {
    this.people = mine?.people ?? new People(r, GHOST);
    this.rig = new Rig(r); this.ghostRig = new Rig(r); this.prog = compileSurface(r.g, SOLID); this.glassP = mine?.glassP ?? r.g.program('car:glass', GLASS_VERTEX, GLASS_FRAGMENT); this.dropsP = mine?.dropsP ?? r.g.program('car:drops', DROPS_VERTEX, DROPS_FRAGMENT); this.ribbons = new Ribbons(mine?.ribbons.paint ?? r.g.program('car:ribbons', GLASS_VERTEX, RIBBON_FRAGMENT(COMMON_CAR)), mine?.ribbons.light ?? r.g.program('car:ribbon light', FULL_VERTEX, RIBBON_LIGHT)); this.glass = { order: 50, draw: c => { this.shine(c); this.drawGlass(c); }, motion: c => this.moveDrops(c) };
  }
  get clothes() { return this.people.ready; }
  /** fetch the chosen car if it is not here yet; the old one stays until the new one is ready */
  async choose(id: CarId, mate?: CoDriverId) {
    this.want = id; this.reader = mate; this.shell = monsterFrame(id) ? bodyFor(id, this.livery(id).body) : undefined;
    if (this.chosen()) return;
    // One delivery, one address. Only look up the next address when the van is free.
    if (this.loading) return this.loading;
    this.loading = this.bring();
    try { await this.loading; } finally { this.loading = null; }
  }
  chosen() { return this.model?.id === this.want && this.model.mate === this.reader && this.model.shell === this.shell; }
  private async bring() {
    while (!this.chosen()) {
      const id = this.want, mate = this.reader, shell = this.shell, current = () => this.want === id && this.reader === mate && this.shell === shell;
      const m = await CarModel.load(this.r.g, id, false, this.model || shell ? { look: this.livery(id), current } : undefined, mate, this.clothes)
        .catch(e => { if (current()) throw e; return null; });
      if (!m) continue;
      if (!current()) { m.dispose(); continue; }
      const old = this.model;
      if (old) {
        const look = this.livery(id), metal = this.metal;
        try { await m.firstCoat(look, metal); } catch (e) { m.dispose(); if (current()) throw e; continue; }
        if (!current()) { m.dispose(); continue; }
        this.painted = JSON.stringify([id, look, metal]);
      } else this.painted = '';
      this.model = m; this.cargo = Cargo.of(m.parts); this.repaint(); this.rig.restart();
      if (old && old !== this.ghostModel) old.dispose();
    }
  }
  /** a model somebody else has made ready; the one before goes */
  adopt(m: CarModel | null) { this.model?.dispose(); this.model = m; this.cargo = m && Cargo.of(m.parts); this.shown = false; if (m) { this.want = m.id; this.reader = m.mate; this.shell = m.shell; this.reset(); } }
  /** resolves once the car that is wanted stands there, however often somebody changed their mind; `whole`: with everything one sees from the driver's seat */
  async ready(whole = false) {
    do {
      if (!this.chosen()) await (this.loading ?? this.choose(this.want, this.reader));
      if (whole) await this.model?.whole;
      await this.model?.painted();
    } while (!this.chosen());
  }
  /** every car has its own colours: the one that is still standing there keeps them until the next has arrived */
  look(livery: (id: CarId) => Livery, metal: number, id?: CarId, who: CoDriverId = 'rory') { this.coDriver = who; this.livery = livery; this.metal = metal; if (!id || this.model?.id === id) this.repaint(); }
  private repaint() { const m = this.model; if (!m) return; const livery = this.livery(m.id); if (m.shell && bodyFor(m.id, livery.body) !== m.shell) return; const key = JSON.stringify([m.id, livery, this.metal]); if (key === this.painted) return; this.painted = key; m.paint(livery, this.metal); }
  stage(place: PlaceId, long = 0) { this.place = place; this.long = long; this.clock = 0; this.dirtColor = lateLook(place)?.dirt ?? DIRT[place as OldPlace]; }
  /** clean, whole and with nobody in it for the length of `work`, whatever the run that is still going on has done to it */
  asNew(work: () => void) {
    const { dirt, snow, dents, loose, heat, lastVel, bodyLean } = this; this.dirt = [0, 0, 0, 0]; this.snow = 0; this.dents = NONE; this.loose = new Map(); this.heat = 0; this.lastVel = [0, 0, 0]; this.bodyLean = [0, 0, 0]; this.parked = true;
    try { work(); } finally { Object.assign(this, { dirt, snow, dents, loose, heat, lastVel, bodyLean, parked: false }); }
  }
  /** clean and whole */
  reset() { this.act?.reset?.(); this.tow?.reset(); this.cargo?.reset(); this.dirt = [0, 0, 0, 0]; this.snow = 0; this.dents.fill(0); this.dentCount = this.battered = 0; this.loose.clear(); this.heat = 0; this.rig.restart(); this.ghostRig.restart(); }

  /** what somebody else, or nobody, has done to it before today. These are the first of the six; whatever happens now comes after them */
  private bruise(much: number, dents: Float32Array, loose: Map<string, number>): number {
    const h = Math.min(1, Math.abs(much)), s = Math.sign(much), [w, , l] = CAR_SPEC[this.want].size, x = w / 2, z = l / 2, n = h < 0.1 ? 0 : h < 0.3 ? 1 : h < 0.55 ? 2 : h < 0.8 ? 3 : 4; dents.fill(0);
    const wide = 0.5 + 0.3 * h, end = x * 0.95 - 0.28; /* at the corners not as far as the number plate: that is flat, and the bumper would bend through it */
    [[s * x * 0.95, 0.62, 0.12 - z, -0.4 * s, 0.9, end], [s * x, 0.66, 0.45, -s, 0.1, wide], [s * x * 0.95, 0.66, z - 0.15, -0.6 * s, -0.8, end], [-s * x, 0.6, -z * 0.55, s, 0.1, wide]].slice(0, n).forEach(([a, b, c, nx, nz, r], i) => dents.set([a, b, c, r, nx, 0, nz, 0.05 + 0.08 * h], i * 8));
    if (h > 0.4) loose.set('bumper_F', 0.5 * h); if (h > 0.7) loose.set(s < 0 ? 'mirror_L' : 'mirror_R', 0.8 * h); return n;
  }
  private knock(e: SimEvent, car: VehicleState) {
    if (e.type !== 'impact' || e.kind === 5 || e.kind >= 9 || e.speed < 2.5) return;
    const shell = monsterFrame(this.want), speed = shell ? knockSpeed(e) : e.speed; if (speed < 2.5) return;
    const inv: Quat = [-car.quat[0], -car.quat[1], -car.quat[2], car.quat[3]], p = qturn(inv, [e.pos[0] - car.pos[0], e.pos[1] - car.pos[1], e.pos[2] - car.pos[2]]), n = qturn(inv, e.normal);
    const hard = Math.min(1, (speed - 2) / 16), i = this.dentCount % 6, size = CAR_SPEC[this.want].size, at: V = [Math.max(-size[0] / 2, Math.min(size[0] / 2, p[0])), Math.max(0.25, Math.min(Math.max(0.95, size[1] - 2.9) /* the box of a truck begins higher up */, p[1] + 0.35)), Math.max(-size[2] / 2, Math.min(size[2] / 2, p[2]))]; this.dentCount++; const far = size[2] > 5 ? size[2] / 4.35 : 1; // on a truck everything is further apart
    // On a monster truck the whole body is above the hubs. The first crease goes into the sill at the edge of the deck.
    if (shell) { at[1] = CAR_SPEC[this.want].eye[1] - .55; at[0] = Math.max(-1, Math.min(1, at[0])); }
    this.dents.set([...at, 0.45 + 0.45 * hard, n[0], n[1] * 0.3, n[2], 0.03 + 0.11 * hard], i * 8);
    for (const name of Object.keys(LOOSE)) { const k = this.model?.index.get(name); if (k === undefined) continue; const side = /_(F|R)L$|_L$/.test(name) ? -1 : /_(F|R)R$|_R$/.test(name) ? 1 : 0, z = /bonnet|bumper_F/.test(name) ? -1.7 : /bootlid|bumper_R|wing/.test(name) ? 1.8 : /door_F|mirror/.test(name) ? -0.3 : 0.7, door = this.model?.doors.get(name), d = door ? Math.hypot((door.lo[0] + door.hi[0]) / 2 - at[0], (door.lo[2] + door.hi[2]) / 2 - at[2]) : Math.hypot((side ? side * 0.85 * far : at[0] * 0.3) - at[0], z * far - at[2]); if (d < 0.95) this.loose.set(name, Math.min(1, (this.loose.get(name) ?? 0) + hard * (1.1 - d) * 0.9)); }
  }

  /** The Sole Trader carries all fourteen faces. Swapping reader needn't fetch the car again. */
  get mate() { return this.model?.id === 'soletrader' ? this.coDriver : this.model?.mate; }

  /** once per picture, before anything is drawn */
  update(f: SceneFrame, mate = this.mate) {
    const m = this.model, car = f.car; this.tyres = [TYRES.indexOf(f.tyres), f.ringed ? 1 : 0]; this.shown = !!car && !!m; this.learner = !!f.learner; this.alone = !!f.alone; if (!this.mine) this.dots = f.dots ?? 0; this.bare = f.bare; this.power = f.lights.power ?? 1; this.time += f.dt; if (f.camera.cut) { this.rig.restart(); this.ghostRig.restart(); } this.inside = !this.mine && f.camera.mode === 'cockpit';
    if (!this.shown) this.rig.restart(); // whoever comes back hasn't flown in from where they were last seen
    if (f.camera.cut && !f.doors) this.open = 0; else this.open = Math.max(0, Math.min(1, this.open + (f.doors ? 1 : -1) * f.dt / 1.5));
    const old = this.mine ? 0 : f.battered ?? 0; this.scraped = Math.abs(old) >= 0.3; if (this.parked) { if (old) this.bruise(old, this.dents = this.still, this.loose); } else if (old !== this.battered) this.dentCount = this.bruise(this.battered = old, this.dents, this.loose);
    if (car && m) {
      this.moment.car = car;
      for (const e of f.events) this.knock(e, car); if (!this.parked) this.cargo?.update(car, f.events, this.ground, f.dt); this.soil(car, f.dt); this.lamps(f); this.count(m, car.s, f.begun ?? 0, f.odometer); this.red = redPlaces(m.id, f.limit ?? Infinity, m.needles.rpm[2], m.dials);
      const dt = Math.max(f.dt, 1e-3), acc: V = f.dt > 0 ? [(car.vel[0] - this.lastVel[0]) / dt, (car.vel[1] - this.lastVel[1]) / dt, (car.vel[2] - this.lastVel[2]) / dt] : [0, 0, 0]; this.lastVel = [...car.vel]; const inv: Quat = [-car.quat[0], -car.quat[1], -car.quat[2], car.quat[3]], la = qturn(inv, acc), ease = 1 - Math.exp(-f.dt * 7); for (let k = 0; k < 3; k++) this.bodyLean[k] += (Math.max(-20, Math.min(20, la[k])) - this.bodyLean[k]) * ease; this.sway(la, f.dt);
      const shake = Math.min(1, Math.abs(car.speed) / 30); this.flapSwing += (Math.max(-0.2, Math.min(0.9, car.speed * 0.013)) + Math.sin(this.time * 31) * 0.10 * shake - this.flapSwing) * (1 - Math.exp(-f.dt * 14)); this.sweep(f.dt, car.speed); this.pull(m, car, f); this.ribbons.update(car, f);
      if (m.popup) this.pop.update(f.dt, car.pos, car.speed, this.parked ? car.throttle > 0.04 || car.rpm > CAR_SPEC[m.id].limit * 0.5 : car.blade); if (this.acting !== m) { this.acting = m; this.act = special(m.id) || m.id === 'moonster' ? actOf(m.id, m.springs) : null; } if (this.act) { const o = this.moment; o.race = f; o.host = this.mine?.shown ? this.mine.moment.car : null; o.events = f.events; o.dt = f.dt; o.time = this.time; o.push = this.bodyLean; o.parked = this.parked; o.mate = mate; o.standing = m.id === 'soletrader' ? this.parked && (f.shed?.pull ?? 1) > .48 : f.shed?.standing; o.inside = this.inside; o.pillion = f.pillion; o.hill = f.hill; o.ground = this.ground; o.camera = this.mine ? undefined : f.camera; o.aspect = this.r.view.aspect; o.reel = this.mine ? null : f.reel; this.act.update(o); } this.pose(this.rig, m, car.pos, car.quat, car.wheels, car, f.dt, false, this.mine ? 0 : f.flat);
      const b = this.r.main; void b;
    }
    const g = f.ghost, other = g && this.ghostFor(g); if (other !== this.ghostOn) this.ghostRig.restart(); // another machine's parts have not come from where these were
    this.ghostOn = other;
    if (g && other) {
      this.ghostPop.update(f.dt, g.pos, null, CAR_SPEC[other.id].fan ? false : undefined);
      if (other.id === 'piggyback') this.ghostReader(other, g, f.dt); else this.haunt(f, g, other);
      this.pose(this.ghostRig, other, g.pos, g.quat, g.wheels, null, f.dt, true);
    }
  }
  /** the rally computer: the clock stands still behind the finish, and at nought before the start */
  private count(m: CarModel, s: number, begun: number, odometer?: number) {
    const t = this.trip, trip = TRIPS[m.id]; if (t.of !== m) { t.of = m; Object.assign(t, tripPlaces(trip, m.dials)); } if (begun > 0) this.clock = begun; else if (s < 5) this.clock = 0;
    trip?.rows.forEach((r, k) => { t.at[k * 4 + 3] = trip.drums ? tripRolls(r.says, trip.figures, s, odometer) : tripSays(r.says, trip.figures, s, this.long, this.clock); });
  }
  /** a giant ice-cream cone on the roof, a frog on the dashboard: they swing against every push, about seventeen times in ten seconds, and settle in two */
  private sway(push: V, dt: number) {
    const w = this.wobble, n = Math.max(1, Math.ceil(dt / 0.01)), h = Math.min(dt, 0.1) / n, soft = (x: number) => Math.max(-25, Math.min(25, x));
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { w[k + 2] += ((k ? soft(push[0]) : soft(-push[2]) + 0.35 * soft(push[1])) * 2.3 - 114 * w[k] - 2.2 * w[k + 2]) * h; w[k] = Math.max(-0.4, Math.min(0.4, w[k] + w[k + 2] * h)); }
  }
  /** what is on the rope behind, and what the engine sets dancing */
  private pull(m: CarModel, car: VehicleState, f: SceneFrame) {
    const spec = CAR_SPEC[m.id]; if (!spec.hook) this.tow = null; else { this.tow ??= new Tow(spec.hook); if (this.ground && !this.parked) this.tow.update(car, this.ground, f.dt); }
    if (spec.fan) { if (f.dt > 0) { this.blow += ((this.parked ? 0.12 : car.fan ?? 1) - this.blow) * (1 - Math.exp(-f.dt * 4)); this.fan = (this.fan + f.dt * 20 * this.blow) % (Math.PI * 2); this.turbo = (this.turbo + f.dt * (3 + 19 * Math.min(1, car.rpm / spec.limit) * (0.35 + 0.65 * car.throttle))) % (Math.PI * 2); } } // slow enough for the eye to follow its blades: faster, and they would seem to stand still or run backwards
    else if (spec.electric && f.dt > 0) this.fan = (this.fan + f.dt * (this.parked ? 3 : 8 + 40 * Math.abs(car.power ?? 0))) % (Math.PI * 2);
    if (!spec.up || f.dt <= 0) return; if (f.events.some(e => e.type === 'backfire')) this.bang = 1; this.bang *= Math.exp(-f.dt * 7); this.fan = (this.fan + f.dt * car.rpm * 0.045) % (Math.PI * 2);
    const push = this.parked ? 0 : Math.min(1, 0.12 + 0.5 * car.throttle + 0.5 * car.rpm / spec.limit) * 0.8; // with every beat of the engine the gas lifts them, and they fall back
    for (const k of [0, 1]) { const beat = Math.sin(this.time * (17 + 30 * car.rpm / spec.limit) + k * 2.1) * 0.5 + 0.5, want = Math.min(1, push * (0.45 + 0.55 * beat) + this.bang * 0.9); this.lids[k] += (want - this.lids[k]) * (1 - Math.exp(-f.dt * (want > this.lids[k] ? 60 : 22))); }
  }
  /** what its load, or a boot, does to the ground, for the dust; null: nothing but wheels touches it */ get towed() { return this.shown ? this.tow?.marks ?? this.act?.marks ?? null : null; }
  /** The ghost has its own moving parts. The early films of the prize truck have the wheels but no heat or flame. */
  private haunt(f: SceneFrame, g: CarPose, m: CarModel) {
    if (this.haunted !== m) { this.haunted = m; this.ghostAct = m.id === 'moonster' || g.shed && special(m.id) ? actOf(m.id, m.springs) : null; }
    if (!this.ghostAct || !g.shed && m.id !== 'moonster') return; const o = this.ghostMoment, c = o.car, way = Math.hypot(g.pos[0] - c.pos[0], g.pos[2] - c.pos[2]);
    if (f.dt > 0 && way < f.dt * 110) { c.speed += (way / f.dt - c.speed) * (1 - Math.exp(-f.dt * 9)); c.s += way; }
    for (let i = 0; i < 3; i++) c.pos[i] = g.pos[i]!; for (let i = 0; i < 4; i++) { c.quat[i] = g.quat[i]!; Object.assign(c.wheels[i]!, g.wheels[i]!); }
    c.shed = g.shed; o.dt = f.dt; o.time = this.time; o.pillion = f.pillion; o.hill = f.hill; o.ground = CAR_SPEC[m.id].shed ? null : this.ground; this.ghostAct.update(o);
  }
  private ghostAct: Act | null = null; private haunted: CarModel | null = null;
  private readonly ghostMoment: Moment = { car: { ...vehicleState(), rpm: 2600 }, events: [], dt: 0, time: 0, push: [0, 0, 0], parked: false, inside: false };
  /** A ghost only knows where its wheels are. It borrows our reader, never our jump, fall or view through the visor. */
  private passenger?: { act: Act; moment: Moment };
  private ghostReader(model: CarModel, pose: CarPose, dt: number) {
    const { act, moment: m } = this.passenger ??= {
      act: actOf('piggyback')!,
      moment: { car: vehicleState(), events: [], dt, time: 0, push: [0, 0, 0], parked: false, inside: false },
    };
    const b = m.car; b.pos = pose.pos; b.quat = pose.quat;
    for (let i = 0; i < 4; i++) { const w = pose.wheels[i]; b.wheels[i].steer = w.steer; b.wheels[i].spin = w.spin; b.wheels[i].travel = w.travel; }
    m.mate = model.mate; m.time = this.time; m.dt = dt; act.update(m);
  }
  private ghostFor(g: CarPose): CarModel | null {
    const id = g.car ?? this.model?.id; if (!id || id === this.model?.id) return this.model;
    const mate = id === 'piggyback' ? this.coDriver : undefined; if (this.ghostModel?.id === id && this.ghostModel.mate === mate) return this.ghostModel;
    if (!this.ghostLoading) {
      this.ghostLoading = true;
      void CarModel.load(this.r.g, id, false, undefined, mate, this.clothes).then(m => {
        m.paint(this.livery(id), this.metal); if (this.ghostModel && this.ghostModel !== this.model) this.ghostModel.dispose(); this.ghostModel = m;
      }, e => {
        console.warn('The ghost drives our own car for now', e); return new Promise<void>(r => setTimeout(r, 5000)); /* asked again with every picture, but the line may rest */
      }).finally(() => { this.ghostLoading = false; });
    }
    return this.model;
  }
  /** what only something from the shed does, and what its parts may know of the moment */ private act: Act | null = null; private acting: CarModel | null = null; private readonly moment = { push: this.bodyLean } as unknown as { -readonly [K in keyof Moment]: Moment[K] };
  private ghostLoading = false; private parked = false; /** the blade on the tail, ours and the ghost's */ private pop = new Popup(); private ghostPop = new Popup();

  private pose(rig: Rig, m: CarModel, pos: V, quat: Quat, wheels: { steer: number; spin: number; travel: number; spinRate?: number }[], car: VehicleState | null, dt: number, ghost: boolean, flat = 0) {
    const t = this.time, order = ['FL', 'FR', 'RL', 'RR', 'ML', 'MR'], big = CAR_SPEC[m.id].rear, slow = (k: number) => (big && k > 1 ? CAR_SPEC[m.id].radius / big[0] : 1) /* bigger wheels turn more slowly */, tow = ghost ? null : this.tow, act = ghost ? (m.id === 'piggyback' ? this.passenger?.act : this.ghostAct) : this.act; let load: Pose[] | null = null;
    if (m.of && m.of.cabin !== m.cabin) m.borrowCrew();
    const wheel = car?.handwheel ?? wheels[0].steer * 11.5 /* a ghost only says where its front wheels point */, lean = qaxis(0, 0, 1, ghost ? 0 : this.bodyLean[0] * 0.004), arms = m.arms && !this.parked ? hold(m.arms, wheel, lean) : null;
    rig.wind = car && !this.parked ? Math.min(1, Math.abs(car.speed) / 25) : 0;
    const cabin = m.cabin;
    if (arms) cabin?.arrange(m.arms!, arms, lean);
    else if (cabin && !this.parked) {
      cabin.pilot.steer(act ? steering(car?.handwheel, wheels[0].steer) : wheel);
      cabin.reader?.lean(lean, false);
    }
    rig.set(cabin?.parts ?? m.parts, pos, quat, (p,i) => {
      if (cabin && i >= cabin.first) return flat ? null : cabin.pose(i, this.parked, this.alone, this.inside && !ghost);
      const n = p.name; let q: Quat = p.turn, at: V = p.at;
      if (flat) {
        if (/^(crew|hands|lplate|caliper_)/.test(n) || this.alone && n.endsWith('_codriver')) return null;
        const spec = CAR_SPEC[m.id];
        if (n.startsWith('wheel_')) {
          const w = wheels[order.indexOf(n.slice(-2))], side = Math.sign(at[0]), tip = flat * Math.PI / 2;
          const y = spec.radius * Math.cos(tip) + spec.tyre * Math.sin(tip) + w.travel * (1 - flat);
          q = qmul(qaxis(0, 0, 1, -side * tip), qaxis(1, 0, 0, -w.spin));
          return { q, at: [at[0] + side * flat * .61, y, at[2]] };
        }
        // Use the same vertical stretch as a spring. The paint, windows and number go with the shell.
        const stretch = 1 - flat * (1 - .22 / spec.size[1]);
        return { q, at: [at[0], at[1] * stretch, at[2]], stretch };
      }
      if (act) { const own = act.pose(n, q, at); if (own !== undefined) return own; }
      if (n.endsWith('_codriver') && (this.alone || this.parked && n !== 'seat_codriver')) return null;
      if (ghost && /interior|crew|needle/.test(n)) return n === 'interior' || n.startsWith('crew') ? { q, at } : null;
      if (n.startsWith('wheel_') || n.startsWith('caliper_')) { const o = order.indexOf(n.slice(-2)), k = o > 3 ? o - 2 /* a third axle does what the last one does */ : o, w = wheels[k]; at = [at[0], at[1] + w.travel, at[2]]; q = qaxis(0, 1, 0, w.steer); if (n[0] === 'w') q = qmul(q, qaxis(1, 0, 0, -(w.spin * slow(k) % (Math.PI * 2)))); return { q, at }; }
      if (n.startsWith('axle_')) { const k = n[5] === 'F' ? 0 : 2, l = wheels[k].travel, r = wheels[k + 1].travel, a = Math.atan((r - l) / CAR_SPEC[m.id].track); return { q: qaxis(0, 0, 1, a), at: [at[0], at[1] + (l + r) / 2, at[2]] }; } // a live axle goes with its two wheels
      if (n === 'horse' || n.startsWith('rope_')) { load ??= tow?.poses(this.parked) ?? []; return load[n === 'horse' ? 0 : Number(n.slice(5)) + 1] ?? null; }
      if (this.bare && !ghost && this.bare.some(b => n.startsWith(b))) return null;
      if (!ghost && !this.parked && (n.startsWith('parcel_') || n.startsWith('turnip_'))) return this.cargo?.pose(n) ?? null;
      if (n.startsWith('lplate')) return this.learner && !ghost ? { q, at } : null;
      if (n.startsWith('strapped_') && !ghost && !this.parked) return { q: qmul(qaxis(1, 0, 0, this.wobble[0] * 0.14), qaxis(0, 0, 1, this.wobble[1] * 0.2)), at }; // it is tied down, and works at its ropes
      if (n.startsWith('wobble_')) return this.parked ? { q, at } : { q: qmul(qaxis(1, 0, 0, this.wobble[0]), qmul(qaxis(0, 0, 1, this.wobble[1]), q)), at };
      if (n.startsWith('lid_')) return { q: qmul(qaxis(1, 0, 0, this.lids[n === 'lid_L' ? 0 : 1] * 1.25), q), at }; if (n.startsWith('turbo_')) return { q: qmul(q, qaxis(0, 0, n === 'turbo_L' ? -1 : 1, this.turbo)), at }; if (/^(fan(_[LR])?|key)$/.test(n)) return { q: qmul(q, qaxis(0, 0, n === 'fan_L' ? -1 : 1, n === 'key' ? Math.sin(this.fan) * 0.35 : this.fan)), at }; /* a pair turns against each other; the key of a car that looks wound up only trembles */
      if (n === 'steering_wheel') return { q: qmul(q, qaxis(...p.axis, wheel)), at };
      if (this.parked && n.startsWith('crew')) return null; if (n === 'crew_driver') return this.inside ? null : { q: lean, at }; if (n === 'crew_codriver') return { q: qaxis(0, 0, 1, this.bodyLean[0] * 0.004), at };
      if (n.startsWith('needle_') && car) { const s = m.needles[n === 'needle_rpm' ? 'rpm' : 'speed'], v = n === 'needle_rpm' ? CAR_SPEC[m.id].electric ? car.power ?? 0 : car.rpm : Math.abs(car.speed) * 3.6; return { q: qmul(q, qaxis(...p.axis, s[0] + (s[1] - s[0]) * Math.min(1.05, v / s[2]))), at }; }
      if (n.startsWith('flap_') && car) return { q: qaxis(1, 0, 0, -this.flapSwing * (n[5] === 'F' ? 0.7 : 1)), at };
      if (n.startsWith('wiper_')) { const w = m.wipers.find(x => m.parts[x.part].name === n); if (w && this.wiping[0] < this.wiping[1] && car) return { q: qmul(qaxis(...w.axis, w.sweep * (0.5 - 0.5 * Math.cos(this.wiping[0] / this.wiping[1] * Math.PI * 2))), q), at }; }
      const hinge = car && this.open > 0 ? m.hinges.get(n) : undefined; if (hinge) { const k = this.open, a = hinge.angle * k * k * k * (k * (k * 6 - 15) + 10), R = qaxis(...hinge.axis, a), d = qturn(R, [at[0] - hinge.pivot[0], at[1] - hinge.pivot[1], at[2] - hinge.pivot[2]]); return { q: qmul(R, q), at: [d[0] + hinge.pivot[0], d[1] + hinge.pivot[1], d[2] + hinge.pivot[2]] }; }
      const pop = n === m.popup?.node ? m.popup : null; if (pop) { const k = (ghost ? this.ghostPop : this.pop).out; q = qmul(qaxis(1, 0, 0, -pop.tilt * k), q); at = [at[0], at[1] + pop.rise * k, at[2]]; }
      const on = pop ? 'bootlid' : n, loose = car ? this.loose.get(on) : undefined; if (loose) return hangs(on, q, at, loose * (1 + 0.35 * Math.sin(t * 23 + p.at[0] * 9) * Math.min(1, Math.abs(car!.speed) / 12)), m);
      return { q, at };
    }, cabin?.first);
    // spinning is blurred by drawing the wheel several times, so for the motion of the picture the wheel only moves with the car
    let fast = 0; wheels.forEach((w, k) => { const i = m.index.get('wheel_' + order[k]); if (i === undefined) return; const rate = (w.spinRate ?? 0) * slow(k), turn = rate * Math.min(0.02, Math.max(dt, 1 / 240)) * 0.6 * (this.r.motionBlur > 0 ? 1 : 0.2); rig.blur[k] = Math.max(-1.3, Math.min(1.3, turn)); fast = Math.max(fast, Math.abs(turn)); if (Math.abs(turn) <= 0.06) return; const was = qmul(quat, qmul(qaxis(0, 1, 0, w.steer), qaxis(1, 0, 0, -(w.spin * slow(k) % (Math.PI * 2))))), twin = k > 1 ? m.index.get('wheel_' + order[k + 2]) : undefined; rig.before(i, was); if (twin !== undefined) rig.before(twin); });
    (rig as Rig & { copies: number }).copies = fast > 0.06 ? WHEEL_COPIES : 1; rig.send();
  }

  /** how far the wind has pushed the big drops up the screen, metres; below about 50 km/h they run down again */ private creep = 0;
  /** the wipers run through heavy rain, and now and then in drizzle and mist */
  private sweep(dt: number, speed: number) {
    this.creep += dt * 0.10 * Math.max(-0.3, Math.min(1, (speed * speed - 200) / 700));
    const w = this.wiping; w[0] = Math.min(98, w[0] + dt); if (w[0] < w[2] || (this.rain < 0.05 && this.dirt[3] < 0.15)) return;
    w[0] = 0; w[1] = (this.model?.wipers.length === 1 ? 1.25 : 1) / (0.9 + this.rain * 0.7); w[2] = w[1] + (this.rain > 0.3 ? 0 : 3.2);
  }

  private soil(car: VehicleState, dt: number) {
    if (dt <= 0) return; const d = this.dirt, v = Math.abs(car.speed), cap = (i: number, x: number, top = 1) => { if (d[i] < top) d[i] = Math.min(top, d[i] + x * dt); };
    for (let i = 0; i < 4; i++) { const w = car.wheels[i]; if (!w.contact || car.shed && (i & 1) && paired(car.wheels, i)) continue; const s = w.surface, throwing = v * 0.0011 + Math.abs(w.slipLong) * 0.0007 + Math.abs(w.slipLat) * 0.0009;
      if (s === 7 || s === 8) this.snow = Math.min(1, this.snow + throwing * dt * 0.9); else if (s === 2) cap(0, throwing * 2.4); else if (s === 13) { cap(0, throwing * 1.2, 0.6); d[1] = Math.max(0, d[1] - dt * 0.02); d[2] = Math.min(1, d[2] + dt * 0.3); } else if (s === 0 || s === 1 || s === 3 || s === 10 || s === 11) { if (w.wet > 0.3) { cap(0, throwing * 0.75, 0.85); cap(1, throwing * 0.5, 0.5); } else { cap(1, throwing * 1.1); cap(0, throwing * 0.12, 0.35); } } else if (s === 4) cap(1, throwing * 1.6); else if (s === 6) cap(1, throwing * 0.25, 0.4); }
    const wetAir = this.r.air.wet; d[2] += (Math.max(wetAir * 0.8, this.rain) - d[2]) * (1 - Math.exp(-dt * 0.15)); d[3] += (Math.max(this.rain, wetAir > 0.6 ? 0.35 : 0) - d[3]) * (1 - Math.exp(-dt * 0.4));
    this.heat += (Math.max(0, car.brake * Math.min(1, v / 22)) - this.heat) * (1 - Math.exp(-dt * (car.brake > 0.1 ? 0.55 : 0.35)));
  }
  /** red turns salmon on film as soon as it is overexposed: under a dark sky the tail lamps are dimmed more than the head lamps */
  private lamps(f: SceneFrame) { const g = this.lampGlow, L = f.lights, k = Math.min(1, (this.r.air.lampPower ?? 14) / 14); g[0] = L.head ? 34 * k : 0; g[1] = L.head && !this.bare?.includes('drive') ? 40 * k : 0; const red = Math.pow(k, 2.4); g[2] = L.head ? 1.6 * red : 0; this.braking += ((L.brake ? 1 : 0) - this.braking) * (1 - Math.exp(-f.dt / (L.brake ? 0.03 : 0.07))); g[3] = Math.max(6.5 * this.braking, L.head ? 0.6 : 0) * red; g[4] = L.reverse ? 9 * k : 0; g[5] = L.lead && this.model?.names.includes('lamp_roof') ? 11 * k : 0; /* the lamp on a taxi's roof; it shares its number with the indicators, which nobody ever uses */ g[6] = Math.max(0, this.heat - 0.35) * 1.3; g[7] = L.head && this.r.air.lampPower ? 0.18 / this.r.air.exposure * this.dials : 0; }
  /** how far the filament of the brake lamps glows, 0..1: it takes a moment to go out */ private braking = 0;
  /** how bright the lit instruments are, next to the middle grey of the scene */ dials = 1.6;

  // ---------------------------------------------------------------------------------------------- drawing
  private eye(pass: 'g' | 'shadow' | 'probe', i: number): ArrayLike<number> { return pass === 'g' ? this.r.view.pos : pass === 'shadow' ? i === LAMP_VIEW ? this.r.lamps.view.pos : this.r.shadows.cascades[i].pos : i === REAR_VIEW ? this.r.rear.view.pos : this.r.probe.views[i].pos; }
  /** passes in which our own car has no business: the pictures taken from its middle, and the light that comes out of it */
  private absent(pass: 'main' | 'g' | 'shadow' | 'probe', i: number): boolean { return this.faint && (pass === 'probe' || pass === 'shadow') || !this.mine && (pass === 'probe' || pass === 'shadow' && i === LAMP_VIEW); }
  private seen: boolean[] = [];
  private rider: V = [0, 0, 0]; private aft: V = [0, 0, 1];
  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }) {
    if (this.absent(kind, index)) return;
    const p = this.rig.pos, x = p[0] - v.pos[0], y = p[1] + .6 - v.pos[1], z = p[2] - v.pos[2];
    let visible = this.shown && sphereVisible(v.planes, v.planeCount, x, y, z, this.tow ? 4.8 : CAR_SPEC[this.want].size[2] > 5 ? 6.9 /* a truck as tall as a house */ : this.act ? 4.2 : 2.9);
    let distance = kind === 'main' ? Math.hypot(x, y, z) : 0;
    // The bike can be out of sight while the rider is still right in front of the camera.
    if (this.shown && this.act && this.moment.hill && (this.moment.car.shed?.[1] ?? 0) > 0) {
      const part = this.model!.index.get('crew_rider_chest');
      if (part !== undefined) {
        this.rig.point(part, this.rider);
        const a = this.rider[0] - v.pos[0], b = this.rider[1] - v.pos[1], c = this.rider[2] - v.pos[2];
        visible ||= sphereVisible(v.planes, v.planeCount, a, b, c, 4.2);
        if (kind === 'main') distance = Math.min(distance, Math.hypot(a, b, c));
      }
    }
    this.seen[kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 8 + index] = visible;
    if (kind === 'main') {
      const d = distance * this.r.view.fov;
      this.lodMain = this.inside || d < 16 ? 0 : d < 48 ? 1 : 2;
      this.nearCrew = this.inside || d < 2.7 ? 0 : d < 12 ? 1 : 2;
      this.behind = false;
      if (this.model?.cabin && this.nearCrew === 1 && d >= 3.8) {
        const a = qturn(this.rig.quat, this.aft, this.rider);
        this.behind = x*a[0] + y*a[1] + z*a[2] < -.83 * distance;
      }
    }
  }
  /** Show just the ghost outline across the lens, keeping the real shadow on the sand. */
  obstructs = false;
  private bindBody(p: Program, m: CarModel, rig: Rig, eye: ArrayLike<number>, ghost: boolean) {
    const round = !ghost && this.tyres[0] === 1 && CAR_SPEC[m.id].bike && !quad(m.id);
    const plain = ghost || isDragster(m.id) || m.springs || m.truckWheels || quad(m.id) || m.shaped && (!!CAR_SPEC[m.id].rear || this.tyres[0] !== m.fitted); // smooth slicks, or tread and ring in the mesh
    const materials = (ghost ? this.ghostAct : this.act)?.materials?.(m.names, m.materials) ?? m.materials;
    if (m.id === 'soletrader' && m.crew?.length) skin(m.crew[1], materials, m.names.indexOf('nut'));
    const at = rig.pos, was = rig.was, pe = this.r.view.prevPos; p.t('uParts', rig.table).f('uAt', at[0] - eye[0], at[1] - eye[1], at[2] - eye[2], this.scraped && !ghost ? 1 : 0).f('uWas', was[0] - pe[0], was[1] - pe[1], was[2] - pe[2], 0).f('uBodyQuat', ...rig.quat).v('uMat', materials).f('uDirt', ...(ghost ? [0, 0, 0, 0] : this.dirt) as [number, number, number, number]).f('uDirtCol', ...this.dirtColor, ghost ? 0.18 / this.r.air.exposure : 0).v('uDent', ghost ? NONE : this.dents).f('uTyre', round ? (m.fitted ? 3 : 4) : plain ? 0 : this.tyres[0], m.tread[0], m.tread[1], m.springs ? 2 : plain ? 0 : this.tyres[1]).f('uTyreBack', m.tread[2], m.tread[3]);
    if (!ghost) { this.lampGlow.set(rig.blur, 8); p.v('uGlow', this.lampGlow); } else { GHOST_GLOW.set(rig.blur, 8); p.v('uGlow', GHOST_GLOW); }
    p.v('uRed', this.red).v('uTripAt', this.trip.at).v('uTripInk', this.trip.ink).t('uLivery', m.livery).t('uFine', m.paintBumps ?? m.livery).t('uCols', m.colors).t('uBumps', m.bumps).v('uDots', m.dots).i('uDotN', ghost || !CAR_SPEC[m.id].dots ? 0 : Math.min(MOST_DOTS, this.dots)).f('uLook', ghost ? this.ghostLook() : 0, m.paintRelief ? 1 : 0, ghost ? 0 : this.snow);
  }
  /** how much of the ghost one sees: less and less when it is right beside or inside one's own car */
  private ghostLook() { if (this.obstructs) return .23; const a = (this.mine ?? this).rig.pos, b = (this.mine ? this.rig : this.ghostRig).pos, d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); return 0.10 + 0.80 * Math.min(1, Math.max(0, (d - 2.5) / 9)); }
  private drawSolid(p: Program, m: CarModel, rig: Rig, lod: number, dark = false) {
    // Every piece from the truck kit is closed, even a tuft of hair. Leave the inside unpainted.
    // The fine tread is smaller than a texel in its shadow.
    if (m.springs) {
      if (dark) lod = Math.min(2, lod + 1);
      this.r.g.cull('back');
    }
    const l = m.lods[lod], g = this.r.g, copies = (rig as Rig & { copies?: number }).copies ?? 1;
    const begin = l.helmets && this.nearCrew ? l.helmets[0] : 0, end = l.wheels[0] - (l.helmets && !this.nearCrew ? l.helmets[1] : 0);
    p.f('uBlur', 0, 1, 0, 0); g.draw(l.solid, 1, begin, end-begin); if (dark) g.draw(l.solid, 1, ...l.belly); const last = l.wheels[l.wheels.length - 1]; if (last > l.wheels[0]) { p.f('uBlur', 0, copies, m.index.get('wheel_FL') ?? 0, 1); if (!m.truckWheels) g.draw(l.solid, copies, l.wheels[0], last - l.wheels[0]); }
    if (l.sets.length) { const ghost = rig === this.ghostRig, [a, b] = m.pieces[ghost ? m.fitted : this.tyres[0]]![ghost ? 0 : this.tyres[1]]!; g.draw(l.solid, copies, l.sets[a], l.sets[b] - l.sets[a]); }
    if (m.springs) g.cull('none');
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    if (this.absent(pass, index)) return; const g = this.r.g, m = this.model, p = this.prog[pass]; g.cull('none');
    if (m && this.shown && this.seen[pass === 'g' ? 0 : pass === 'shadow' ? 1 + index : 8 + index]) { const pale = this.faint || this.obstructs && pass === 'g'; this.bindBody(p.use(), m, this.rig, this.eye(pass, index), pale); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); this.drawSolid(p, m, this.rig, pass === 'g' ? this.lodMain : pass === 'probe' || index === LAMP_VIEW ? index === REAR_VIEW ? 1 : 2 : index === 0 ? Math.min(1, this.lodMain) : index === 1 ? 1 : 2, pass === 'shadow');
      if (m.crew?.length) this.people.draw(m.crew, this.rig, pass === 'g' ? this.nearCrew : pass === 'shadow' && !index && !this.nearCrew ? 1 : 2, this.eye(pass, index), pass === 'shadow' ? p : null, pass === 'probe', pale ? this.ghostLook() : 0, this.dirt, this.dirtColor, pass === 'g' && this.behind);
    }
    if (pass === 'g' && this.ghostOn) { this.bindBody(p.use(), this.ghostOn, this.ghostRig, this.eye(pass, 0), true); this.drawSolid(p, this.ghostOn, this.ghostRig, 1);
      if (this.ghostOn.crew?.length) this.people.draw(this.ghostOn.crew, this.ghostRig, 1, this.r.view.pos, null, false, this.ghostLook(), this.dirt, this.dirtColor);
    }
  }
  private pane(p: Program, m: CarModel) {
    const w = WIPERS, n = Math.min(2, m.wipers.length); for (let i = 0; i < n; i++) { const q = m.wipers[i]; w.set([...q.at, q.reach * (n === 1 ? 1.25 : 1.08) /* the stream of air keeps a little more clear than the blade itself */, ...q.axis, q.sweep, ...q.rest, q.reach * 0.26], i * 12); }
    p.f('uBlur', 0, 1, 0, 0).f('uPane', m.names.indexOf('glass'), this.creep, this.inside ? 1 : 0, this.dirt[3]).v('uWiper', w).f('uWipeT', this.wiping[0], this.wiping[1], this.wiping[2], n);
  }
  /** the ribbons of light, before the glass */
  private shine(c: VeilContext) {
    const m = this.model, g = c.g; if (!m || !this.shown || this.faint || !CAR_SPEC[m.id].electric || !m.paintBumps) return; const { paint, light } = this.ribbons, size = CAR_SPEC[m.id].size, grey = 0.18 / this.r.air.exposure, dark = !!this.r.air.lampPower, bind = (p: Program) => { c.bind(p); this.bindBody(p, m, this.rig, this.r.view.pos, false); this.ribbons.bind(p, m.names.indexOf('paint'), grey, dark, this.parked, this.inside); };
    if (dark || this.parked) { bind(light.use()); light.t('uG0', c.solid[0]).t('uG1', c.solid[1]).f('uHull', size[0] / 2, size[2] / 2, 0, 0); if (CAR_SPEC[m.id].fan) light.f('uPatch', 0.07, 0.978, 0.11, 0.978); else light.f('uPatch', 0.755, 0.85, 0.79, 0.85); g.full(light); } if (!this.seen[0]) return;
    const l = m.lods[this.lodMain]; bind(paint.use()); paint.f('uBlur', 0, 1, 0, 0); g.draw(l.solid, 1, 0, l.wheels[0]);
  }
  private drawGlass(c: VeilContext) {
    const m = this.model; if (!m || !this.shown || !this.seen[0] || this.faint || this.obstructs) return; const p = this.glassP.use(), g = c.g; c.bind(p); this.r.probe.bind(p, this.r.view.pos); p.t('uSky', this.r.sky.tex).f('uSkyTurn', this.r.sky.turn);
    this.bindBody(p, m, this.rig, this.r.view.pos, false); this.pane(p, m); g.draw(m.lods[Math.min(1, this.lodMain)].glass);
  }
  private moveDrops(c: VeilContext) {
    const m = this.model; if (!m || !this.shown || !this.inside || this.dirt[3] < 0.02) return; const p = this.dropsP.use(); c.bind(p); this.bindBody(p, m, this.rig, this.r.view.pos, false); this.pane(p, m); c.g.draw(m.lods[Math.min(1, this.lodMain)].glass);
  }
  /** One fitting, using the very poses sent to the card. That includes the wheels, a horse if there is one, and anybody who stays on board. */
  underSheet(red = false) {
    this.shown = false;
    const m = this.model!, panels = red && m.cape || m.panels;
    return panels.flatMap(n => {
      const part = this.rig.still(m.index.get(n.name) ?? 0);
      return part && n.parts.length ? [{ ...part, parts: n.parts }] : [];
    });
  }
  /** pose for everything that asks where the car is: ray tracing, shade under the car, lamps */
  get glow(): ArrayLike<number> { return this.lampGlow; }
  get soilColor(): V { return this.dirtColor; }
  /** Where to put something the rider wears or holds, after the bones have moved. */
  joint(name: string, out: V, q: Quat) {
    const i = this.model?.index.get(name);
    return this.shown && i !== undefined && this.rig.joint(i, out, q);
  }
  turbine(ghost = false) {
    if (!(ghost ? this.ghostOn : this.model)?.shell?.jet) return;
    const rig = ghost ? this.ghostRig : this.rig;
    return (ghost ? this.ghostAct : this.act)?.pose('spring_turbine', rig.quat, rig.pos);
  }
  /** Spill orange light on the ground behind the exhaust through the two existing tail lights. */
  private get burn() { return this.shown && this.model?.shell?.jet ? this.moment.car.shed?.[2] ?? 0 : 0; }
  get tailGlow() { return (this.glow[2] * .35 + this.glow[3] * .5) * .056 + 1.65 * this.burn; }
  get backGlow() { return this.glow[4] * .28 + .32 * this.burn; }
  get headlamp() { return this.act?.headlamp; }
  get where(): { pos: V; quat: Quat; on: boolean } { return { pos: this.rig.pos, quat: this.rig.quat, on: this.shown }; }
}
const NONE = new Float32Array(48), GHOST_GLOW = new Float32Array(12), WIPERS = new Float32Array(24);
