import type { Ground, StageData, VehicleState } from '../../contracts.ts';
import type { OldPlace } from '../../stage/places.ts';
import { lateLook } from '../place/index.ts';
import { Rng } from '../../shared/rng.ts';
import { sphereVisible } from '../frame.ts';
import type { Mesh, Tex } from '../gl.ts';
import { uploadPart, type Part } from '../glb.ts';
import { IDS_GLSL, type IdList } from '../ids.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { flySea, seaFlocks, type SeaLife, type SeaWay } from '../sea/birds.ts';
import { compileSurface, type SurfaceDef } from '../surface.ts';
import type { Hides, Roost } from './place.ts';

/** what a bird looks like and how it flies. Lengths in metres; wing outline as [share of the half span, leading edge, trailing edge] in half spans */
interface Plumage {
  half: number; wing: [number, number, number][]; fingers: number; length: number; girth: number;
  /** z, y, radius from the tip of the bill to the root of the tail, in body lengths */ body: [number, number, number, string][]; tail: [number, number]; legs: number; /** how far a standing bird lifts its head, in body lengths */ stand: number; neck: boolean;
  back: string; tips: string; /** hind edge of the arm, where it is not that of the tips */ trail?: string; lining: string | null; beat: number; speed: number; lift: number;
}
const SHORT = (bill: string, head: string, body: string): Plumage['body'] => [[-.60, .02, .004, bill], [-.53, .025, .020, bill], [-.47, .03, .045, head], [-.40, .03, .066, head], [-.30, .015, .070, body], [-.12, 0, .105, body], [.10, 0, .098, body], [.30, .01, .052, body], [.42, .015, .020, body]];
const LONG = (bill: string, head: string, neck: string, body: string): Plumage['body'] => [[-1.02, .02, .003, bill], [-.90, .024, .012, bill], [-.86, .026, .026, head], [-.80, .024, .030, head], [-.70, .01, .024, neck], [-.42, 0, .032, neck], [-.28, 0, .070, body], [-.08, 0, .110, body], [.12, 0, .095, body], [.32, .01, .045, body], [.42, .012, .018, body]];
export const BIRDS: Record<string, Plumage> = {
  crow: { half: .47, wing: [[0, -.22, .22], [.25, -.29, .21], [.5, -.33, .15], [.72, -.25, .12]], fingers: 6, length: .47, girth: 1, body: SHORT('17171a', '0f0f12', '121216'), tail: [.17, .10], legs: .10, stand: .12, neck: false, back: '101014', tips: '0b0b0e', lining: null, beat: 3.3, speed: 10, lift: .10 },
  chough: { half: .40, wing: [[0, -.24, .24], [.25, -.31, .23], [.5, -.34, .17], [.72, -.27, .13]], fingers: 6, length: .38, girth: 1, body: SHORT('e0b030', '0f0f12', '101014'), tail: [.17, .09], legs: .08, stand: .12, neck: false, back: '0f0f13', tips: '0b0b0e', lining: null, beat: 3.6, speed: 10, lift: .14 },
  egret: { half: .46, wing: [[0, -.22, .24], [.25, -.28, .23], [.5, -.31, .17], [.74, -.24, .12]], fingers: 5, length: .46, girth: .82, body: SHORT('d9a63a', 'ece4d2', 'efeee8'), tail: [.10, .06], legs: .20, stand: .30, neck: false, back: 'efeee9', tips: 'eceae4', lining: null, beat: 3.1, speed: 9, lift: .10 },
  vulture: { half: 1.18, wing: [[0, -.13, .21], [.25, -.17, .22], [.5, -.20, .19], [.75, -.17, .14]], fingers: 7, length: .95, girth: 1.05, body: SHORT('3a3634', 'b8a698', '4a3a2c'), tail: [.13, .10], legs: 0, stand: 0, neck: false, back: '4b3a2b', tips: '1d1815', lining: 'b9a78e', beat: 1.5, speed: 11, lift: .13 },
  eagle: { half: 1.05, wing: [[0, -.13, .20], [.25, -.17, .22], [.5, -.20, .19], [.75, -.17, .13]], fingers: 7, length: .85, girth: 1, body: SHORT('3d3a36', '8a6236', '3b2a1d'), tail: [.24, .13], legs: 0, stand: 0, neck: false, back: '3a2a1e', tips: '1c1612', lining: '5a4532', beat: 1.6, speed: 12, lift: .16 },
  cockatoo: { half: .49, wing: [[0, -.24, .26], [.25, -.31, .26], [.5, -.33, .20], [.72, -.25, .14]], fingers: 6, length: .48, girth: 1.12, body: SHORT('2f2c2a', 'f3e8a0', 'f4f2ea'), tail: [.15, .10], legs: .06, stand: .16, neck: false, back: 'f6f4ee', tips: 'f1efe6', lining: 'f0e6ae', beat: 3.0, speed: 11, lift: .13 },
  gull: { half: .68, wing: [[0, -.16, .16], [.25, -.21, .15], [.5, -.23, .10], [.74, -.16, .06]], fingers: 4, length: .56, girth: 1, body: SHORT('d9a93a', 'f2f2ee', 'f0f0ec'), tail: [.15, .08], legs: .07, stand: .14, neck: false, back: '9ba4ac', tips: '26272a', trail: 'eeeeea', lining: 'ecece8', beat: 2.6, speed: 10, lift: .10 },
  gannet: { half: .90, wing: [[0, -.10, .13], [.25, -.14, .12], [.5, -.15, .08], [.76, -.11, .05]], fingers: 4, length: .92, girth: .9, body: SHORT('aebac2', 'e6cd8c', 'f3f3ef'), tail: [.20, .05], legs: 0, stand: 0, neck: false, back: 'f2f2ee', tips: '1b1b1d', trail: 'f2f2ee', lining: 'f0f0ec', beat: 2.4, speed: 15, lift: .07 },
  crane: { half: 1.10, wing: [[0, -.12, .15], [.25, -.17, .15], [.5, -.19, .11], [.75, -.14, .09]], fingers: 7, length: 1.0, girth: .92, body: LONG('6f6a58', '2a2a2c', '55585c', '9a9da0'), tail: [.10, .06], legs: .62, stand: .5, neck: true, back: '9b9ea1', tips: '1b1c1f', lining: 'a9acae', beat: 2.3, speed: 19, lift: .06 },
};

const paint = (hex: string) => [0, 2, 4].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return Math.round(Math.sqrt(c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * 255); });
/** One bird with its wings spread, nose towards -Z. uv = (metres out along the wing, which part: 0 body, 1 wing, 2 legs) */
export function birdPart(b: Plumage): Part {
  const P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], add = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, part: number, hex: string, lining = 0) => { const l = Math.hypot(nx, ny, nz) || 1; P.push(x, y, z); N.push(nx / l, ny / l, nz / l); U.push(u, part); C.push(...paint(hex), lining); return P.length / 3 - 1; };
  const sides = 10, L = b.length, first = P.length / 3; // the body: rings from the bill to the tail
  for (const [z, y, r, hex] of b.body) for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832; add(Math.sin(a) * r * L * b.girth, y * L + Math.cos(a) * r * L, z * L, Math.sin(a), Math.cos(a), 0, 0, 0, hex); }
  for (let k = 0; k < b.body.length - 1; k++) for (let i = 0; i < sides; i++) { const a = first + k * sides + i, c = first + k * sides + (i + 1) % sides; I.push(a, a + sides, c, c, a + sides, c + sides); }
  const root = add(0, .015 * L, .30 * L, 0, 1, 0, 0, 0, b.back), fan: number[] = []; for (let i = 0; i <= 6; i++) { const q = i / 3 - 1; fan.push(add(q * b.tail[1] * L * 1.25, .012 * L - Math.abs(q) * .012 * L, (.42 + b.tail[0] * (1 - .18 * q * q)) * L, 0, 1, 0, 0, 0, b.neck ? b.tips : b.back)); } for (let i = 0; i < 6; i++) I.push(root, fan[i], fan[i + 1]);
  if (b.legs) for (const s of [-1, 1]) { const w = .009 * Math.max(1, b.half * 1.2), x = s * .035 * L * 1.6, z0 = .16 * L, y0 = -.05 * L, a = [add(x - w, y0, z0, 0, 1, 0, 0, 2, '2b2826'), add(x + w, y0, z0, 0, 1, 0, 0, 2, '2b2826'), add(x - w, y0, z0 + b.legs, 0, 1, 0, 0, 2, '2b2826'), add(x + w, y0, z0 + b.legs, 0, 1, 0, 0, 2, '2b2826'), add(x, y0 + w * 2, z0 + b.legs * .5, 0, 1, 0, 0, 2, '2b2826')]; I.push(a[0], a[1], a[4], a[1], a[3], a[4], a[3], a[2], a[4], a[2], a[0], a[4]); }
  const h = b.half, r0 = .07 * L, y0 = .045 * L;
  for (const s of [-1, 1]) {
    const row: number[][] = [], face = (...t: number[]) => { if (s > 0) I.push(t[0], t[1], t[2]); else I.push(t[0], t[2], t[1]); };
    for (let k = 0; k < 7; k++) { // the arm: a cambered sheet
      const t = k / 6 * b.wing[3][0], j = Math.min(2, b.wing.findIndex((w, i) => i < 3 && t <= b.wing[i + 1][0])), A = b.wing[j], B = b.wing[j + 1], q = (t - A[0]) / (B[0] - A[0]), e = q * q * (3 - 2 * q), le = A[1] + (B[1] - A[1]) * e, te = A[2] + (B[2] - A[2]) * e;
      row.push([0, .33, 1].map((c, i) => add(s * (r0 + t * h), y0 + (i === 1 ? .022 * h : 0), (le + (te - le) * c) * h, s * -.05, 1, i === 0 ? -.5 : i === 2 ? .25 : 0, t * h, 1, i !== 2 ? b.back : b.trail ?? b.tips, i < 2 ? 255 : 40)));
    }
    for (let k = 0; k < 6; k++) for (let c = 0; c < 2; c++) { const a = row[k][c], d = row[k][c + 1], e = row[k + 1][c], f = row[k + 1][c + 1]; face(a, d, e); face(e, d, f); }
    const T = b.wing[3], x0 = T[0]; // the hand: long feathers, spread like fingers
    for (let i = 0; i < b.fingers; i++) { const q = i / (b.fingers - 1), z = T[1] + (T[2] - T[1]) * (q * .86 + .07), a = -.16 + 1.12 * q, len = (1 - x0) * (1.12 - .42 * q), w = (T[2] - T[1]) / b.fingers * .78, dx = Math.cos(a), dz = Math.sin(a), at = (l: number, o: number, up: number, hex: string) => add(s * (r0 + (x0 - .02 + dx * l - dz * o) * h), y0 + up * h, (z + dz * l + dx * o) * h, 0, 1, 0, (x0 + dx * l) * h, 1, hex, 0);
      const p = [at(0, -w, 0, b.back), at(0, w, 0, b.back), at(len * .55, -w * .8, .012, b.tips), at(len * .55, w * .8, .012, b.tips), at(len, -w * .12, .045, b.tips), at(len * .96, w * .35, .045, b.tips)]; face(p[0], p[1], p[2]); face(p[2], p[1], p[3]); face(p[2], p[3], p[4]); face(p[4], p[3], p[5]); }
  }
  return { position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), color: new Uint8Array(C), index: new Uint32Array(I) } as unknown as Part;
}

const TEXELS = 3, WIDTH = 8, STRIDE = WIDTH * 4;
const surface: SurfaceDef = {
  name: 'birds', twoSided: true, passes: ['g', 'shadow'], varyings: ['vec3 vHue', 'float vLining', 'float vFolded'],
  vertexHead: `
    ${IDS_GLSL}
    uniform sampler2D uFlock; uniform vec4 uWing; /* where the wing begins, its elbow, how far it is raised in a glide, half span */ uniform vec4 uHip; /* y and z of the hip, how far a standing bird lifts its head, length of the body */
    layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv; layout(location=4) in vec4 aColor;
    /* a: place and heading; b: pitch, bank, beat of the wings, folded; c: strength of the beat, size */
    vec3 flown(int row, int from, inout vec3 n) {
      vec4 a = texelFetch(uFlock, ivec2(from, row), 0), b = texelFetch(uFlock, ivec2(from + 1, row), 0), c = texelFetch(uFlock, ivec2(from + 2, row), 0); vec3 p = aPosition; n = aNormal;
      if (aUv.y > 0.5 && aUv.y < 1.5) {
        float s = sign(p.x), out_ = aUv.x, in_ = min(out_, uWing.y), hand = max(out_ - uWing.y, 0.0), up = sin(b.z), A = uWing.z + c.x * up, B = c.x * 0.75 * sin(b.z - 1.0) - 0.10 * c.x, bend = max(0.0, cos(b.z)) * c.x * 0.22; /* the hand follows the arm, and is drawn in on the way up */
        vec3 w = vec3(s * (uWing.x + in_ * cos(A) + hand * cos(A + B) * (1.0 - bend)), p.y + in_ * sin(A) + hand * sin(A + B), p.z + hand * bend * 0.6), k = vec3(s * (uWing.x * 1.25 + 0.02 * in_), p.y * 0.7 - (p.z + in_ * 0.1) * 0.42, p.z * 0.45 + out_ * 0.42 - 0.04);
        p = mix(w, k, b.w); float t = hand > 0.0 ? A + B : A; n = normalize(mix(vec3(-s * sin(t) * n.y, cos(t) * n.y, n.z), vec3(s, 0.35, 0.0), b.w));
      } else if (aUv.y > 1.5) { vec2 q = p.yz - uHip.xy; float t = b.w * 1.45; p.yz = uHip.xy + vec2(q.x * cos(t) - q.y * sin(t), q.y * cos(t) + q.x * sin(t)); }
      else { float f = -p.z / uHip.w; p.y += (uHip.z * smoothstep(0.08, 0.43, f) - max(0.0, f - 0.40) * 0.45 * uHip.w) * b.w; p.z += uHip.z * 0.30 * smoothstep(0.08, 0.43, f) * b.w; } /* the neck goes up, the bill stays level */
      p *= c.y; float r = b.y, t = b.x + b.w * 0.18; p.xy = vec2(p.x * cos(r) - p.y * sin(r), p.y * cos(r) + p.x * sin(r)); n.xy = vec2(n.x * cos(r) - n.y * sin(r), n.y * cos(r) + n.x * sin(r));
      p.yz = vec2(p.y * cos(t) - p.z * sin(t), p.z * cos(t) + p.y * sin(t)); n.yz = vec2(n.y * cos(t) - n.z * sin(t), n.z * cos(t) + n.y * sin(t));
      float h = a.w, C = cos(h), S = sin(h); p = vec3(p.x * C + p.z * S, p.y, p.z * C - p.x * S); n = vec3(n.x * C + n.z * S, n.y, n.z * C - n.x * S); return p + a.xyz - uCam.xyz;
    }`,
  vertex: `
    int row = int(fetchId(gl_InstanceID)); vec3 n; rel = flown(row, 0, n); normal = n;
    #ifdef PASS_G
    vec3 old; prevRel = flown(row, ${TEXELS}, old) + uCamDelta.xyz;
    #endif
    vHue = aColor.rgb * aColor.rgb; vLining = aColor.a; vFolded = aUv.y > 0.5 && aUv.y < 1.5 ? texelFetch(uFlock, ivec2(1, row), 0).w : 0.0;`,
  surfaceHead: `uniform vec4 uLining;`,
  surface: `s.albedo = vHue; if (vFolded > 0.5) { s.geo = normalize(vNormal); s.normal = s.geo; } /* a folded wing shows its back, whichever way it was turned over */ else if (!s.front) s.albedo = mix(s.albedo, uLining.rgb, uLining.w * vLining); s.rough = 0.72;`,
};

type Way = 'soar' | 'loop' | 'pass' | 'rest' | SeaWay;
export interface Bird { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; bank: number; beat: number; power: number; fold: number; size: number; seed: number; hx: number; hy: number; hz: number; late: number }
export interface Flock { kind: string; way: Way; x: number; y: number; z: number; s: number; first: number; count: number; /** seconds since it took off or set out; negative = not yet */ t: number; dx: number; dz: number; /** a passing flock comes from the right (1) or the left (-1) */ side: number }
/** a passing flock sets out this far ahead of the car and to its side, and drifts across */
const OUT = 122, BESIDE = 22, DRIFT = 0.22, ALONG = Math.sqrt(1 - DRIFT * DRIFT);
/** which birds live where; none in the snow and at night */
export interface Life { soar?: [string, number, number]; loop?: [string, number, number]; pass?: [string, number, number]; rest?: [string, number, number]; /** only by the sea */ sea?: SeaLife } // kind, flocks on 3.5 km, birds in each
const LIFE: Record<OldPlace, Life> = {
  terra: { soar: ['vulture', 2.4, 6], rest: ['egret', 3.4, 13] }, glen: { loop: ['crow', 1.6, 9], rest: ['crow', 3, 10] }, jarvi: { pass: ['crane', 2.6, 11], rest: ['crow', 2, 9] }, col: { soar: ['eagle', 1.6, 1], loop: ['chough', 1.8, 9], rest: ['chough', 2.4, 9] }, fjell: {},
};

/** Where the flocks are, from the stage alone. `roosts` = open spots beside the road, chosen with the animals. */
export function flocksOf(stage: StageData, ground: Ground, roosts: Roost[], hides: Hides = () => 0): { flocks: Flock[]; birds: Bird[] } {
  const R = stage.road, rng = new Rng(stage.spec.seed, 8221), life = lateLook(stage.spec.place)?.birds ?? LIFE[stage.spec.place as OldPlace], flocks: Flock[] = [], birds: Bird[] = [], foul = /rain|storm/.test(stage.spec.look), share = Math.max(0.7, R.length / 3500), at = (s: number) => Math.max(0, Math.min(R.count - 1, Math.round(s - R.s0)));
  const put = (kind: string, way: Way, x: number, y: number, z: number, s: number, count: number) => { const f: Flock = { kind, way, x, y, z, s, first: birds.length, count, t: way === 'rest' || way === 'pass' ? -1 : 0, dx: 0, dz: 0, side: 1 }; for (let i = 0; i < count; i++) birds.push({ x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, bank: 0, beat: rng.next() * 6.28, power: 0, fold: 0, size: 0.9 + 0.2 * rng.next(), seed: rng.int(1, 1e6), hx: x, hy: y, hz: z, late: rng.next() }); flocks.push(f); return f; };
  /** 0..1: how well a driver at sample e sees a point in the sky */
  const plain = (e: number, x: number, y: number, z: number) => {
    const ex = R.x[e], ey = R.y[e] + 1.3, ez = R.z[e], dx = x - ex, dz = z - ez, side = Math.abs(wrap(Math.atan2(-dx, -dz) - R.psi[e])); if (side > 0.6 || (y - ey) / Math.hypot(dx, dz) > 0.21) return 0; /* the picture from behind the car ends 12 degrees above the horizon */
    for (let t = 0.1; t < 1; t += 0.08) if (ground.height(ex + dx * t, ez + dz * t) > ey + (y - ey) * t) return 0; return Math.max(0, 1 - hides(ex, ey, ez, x, y, z)) * Math.cos(side * 2);
  };
  for (const way of ['soar', 'loop'] as const) { const l = life[way]; if (!l || foul) continue; const n = Math.max(1, Math.round(l[1] * share)); for (let k = 0; k < n; k++) { let best = 0, bx = 0, by = 0, bz = 0, bs = 0;
    for (let tries = 0; tries < 60; tries++) { // a piece of sky that lies ahead of the driver for a while
      const s = 140 + (R.length - 200) * (k + 0.15 + 0.7 * rng.next()) / n, i = at(s), d = rng.range(-70, 70), x = R.x[i] + Math.cos(R.psi[i]) * d, z = R.z[i] - Math.sin(R.psi[i]) * d, y = Math.max(ground.height(x, z), R.y[i]) + (way === 'soar' ? rng.range(18, 30) : rng.range(13, 22)); let v = 0;
      for (const back of [80, 110, 145, 185]) v += plain(at(s - back), x, y, z);
      if (v > best) { best = v; bx = x; by = y; bz = z; bs = s; } }
    if (best > 0) put(l[0], way, bx, by, bz, bs, l[2]); } }
  if (life.pass && !foul) { const [kind, many, count] = life.pass, n = Math.max(1, Math.round(many * share)); for (let k = 0; k < n; k++) { let best = 1.6, bs = -1, bside = 1;
    for (let tries = 0; tries < 120; tries++) { // where the sky above the road is open for the seconds in which they fly ahead of the car
      const s = 60 + (R.length - 420) * (k + 0.05 + 0.85 * rng.next()) / n, i = at(s), side = rng.chance(0.5) ? 1 : -1, ux = -Math.sin(R.psi[i]), uz = -Math.cos(R.psi[i]), x = R.x[i] + ux * OUT + uz * side * BESIDE, z = R.z[i] + uz * OUT - ux * side * BESIDE, dx = ux * ALONG - uz * side * DRIFT, dz = uz * ALONG + ux * side * DRIFT, y = skyOver(ground, x, z, dx, dz, R.y[i]); let v = 0;
      for (let t = 0.5; t < 6; t++) v += plain(at(s + 26 * t), x + dx * BIRDS[kind].speed * t, y, z + dz * BIRDS[kind].speed * t); if (v > best) { best = v; bs = s; bside = side; } }
    if (bs > 0) { const i = at(bs); put(kind, 'pass', R.x[i], R.y[i], R.z[i], bs, count).side = bside; } } }
  if (life.rest) { const [kind, many, count] = life.rest; for (const r of roosts.slice(0, Math.max(1, Math.round(many * share)))) { const f = put(kind, 'rest', r.x, ground.height(r.x, r.z), r.z, r.s, count); let kept = 0;
    for (let i = 0; i < count; i++) for (let tries = 0; tries < 12; tries++) { const a = rng.next() * 6.283, d = 0.6 + 4.6 * Math.sqrt(rng.next()), x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (!r.ok(x, z) || birds.slice(f.first, f.first + kept).some(b => Math.hypot(b.hx - x, b.hz - z) < 0.55)) continue; const b = birds[f.first + kept++]; b.hx = b.x = x; b.hz = b.z = z; b.hy = b.y = ground.height(x, z); b.fold = 1; b.yaw = rng.range(-3.14, 3.14); break; }
    f.count = kept; birds.length = f.first + kept; if (!kept) flocks.pop(); } }
  if (life.sea) seaFlocks(stage, ground, life.sea, put);
  return { flocks, birds };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const skyOver = (ground: Ground, x: number, z: number, dx: number, dz: number, y: number) => Math.max(ground.height(x, z), ground.height(x + dx * 150, z + dz * 150), y) + 19;
/** One flock, one step. Reads the car, never touches it. */
export function fly(f: Flock, birds: Bird[], ground: Ground, dt: number, time: number, car: VehicleState | null, horn: boolean, wind: readonly [number, number] = [0.8, 0.6]) {
  const k = BIRDS[f.kind]; if (f.way === 'hang' || f.way === 'dive' || f.way === 'follow') { for (let i = 0; i < f.count; i++) flySea(f, birds[f.first + i], i, time, dt, k.beat, wind); return; }
  const cx = car ? car.pos[0] : 1e9, cz = car ? car.pos[2] : 1e9, cvx = car ? car.vel[0] : 0, cvz = car ? car.vel[2] : 0, far = Math.hypot(f.x - cx, f.z - cz);
  if (f.way === 'rest') {
    if (f.t < 0) { const reach = 24 + Math.min(34, Math.hypot(cvx, cvz) * 1.15); if (far < reach || (horn && far < 90)) { f.t = 0; const l = Math.max(1, far); f.dx = (f.x - cx) / l; f.dz = (f.z - cz) / l; } }
    else { f.t += dt; if (far > 420) { f.t = -1; for (let i = f.first; i < f.first + f.count; i++) { const b = birds[i]; b.x = b.hx; b.y = b.hy; b.z = b.hz; b.vx = b.vy = b.vz = 0; b.fold = 1; b.pitch = b.bank = b.power = 0; } } }
  } else if (f.way === 'pass') {
    // it sets out ahead of the car, flies along with it for a while and crosses the road
    const l = Math.hypot(cvx, cvz); if (f.t < 0) { if (far < 25 && l > 6) { f.t = 0; const s = f.side, ux = cvx / l, uz = cvz / l; f.dx = ux * ALONG - uz * s * DRIFT; f.dz = uz * ALONG + ux * s * DRIFT; const x = cx + ux * OUT + uz * s * BESIDE, z = cz + uz * OUT - ux * s * BESIDE, y = skyOver(ground, x, z, f.dx, f.dz, car!.pos[1]); for (let i = f.first; i < f.first + f.count; i++) { const b = birds[i], n = i - f.first, row = Math.ceil(n / 2), side = n & 1 ? 1 : -1; b.hx = x - f.dx * row * 2.7 + f.dz * side * row * 2.1; b.hz = z - f.dz * row * 2.7 - f.dx * side * row * 2.1; b.hy = y + Math.sin(b.seed) * 0.5; } } }
    else { f.t += dt; if (far > 700) f.t = -1; }
  }
  let down = 0;
  for (let i = f.first; i < f.first + f.count; i++) {
    const b = birds[i], n = i - f.first; let tx = b.x, ty = b.y, tz = b.z, power = 0.75, speed = k.speed;
    if (f.way === 'soar') { const r = 13 + n * 4.5 + (b.seed % 5), w = k.speed / r, a = time * w + b.late * 6.283, dir = f.s % 2 < 1 ? 1 : -1; tx = f.x + Math.cos(a) * r; tz = f.z + Math.sin(a * dir) * r; ty = f.y + n * 2.4 + Math.sin(time * 0.17 + b.late * 6) * 2.2; power = Math.max(0, Math.sin(time * 0.21 + b.late * 31) - 0.93) * 10; }
    else if (f.way === 'loop') { const q = time * 0.16 + 0.05 * n * b.late, a = 2 * b.late * 6.283; tx = f.x + Math.sin(q) * 46 + Math.cos(a + time * 0.31) * (3 + (n % 4) * 2.1); tz = f.z + Math.sin(2 * q) * 24 + Math.sin(a + time * 0.27) * (3 + (n % 3) * 2.6); ty = f.y + Math.sin(q * 1.7) * 4 + Math.sin(time * 0.6 + a) * 1.8; power = Math.sin(time * 0.7 + b.late * 9) > (f.kind === 'chough' ? 0.1 : 0.72) ? 0.08 : 0.75; }
    else if (f.way === 'pass') { if (f.t < 0) { b.power = 0; b.y = -1e4; continue; } tx = b.hx + f.dx * k.speed * f.t; tz = b.hz + f.dz * k.speed * f.t; ty = b.hy + Math.sin(f.t * 0.5 + n) * 0.35; power = Math.sin(f.t * 0.45 + n * 0.35) > 0.93 ? 0.08 : 0.55; }
    else {
      const gone = f.t - b.late * 0.55; if (gone < 0) { const p = time * 0.4 + b.late * 40, peck = Math.sin(p) > 0.55 ? Math.max(0, Math.sin(p * 9)) : 0; b.pitch = -0.55 * peck; b.y = b.hy; b.x = b.hx; b.z = b.hz; b.vx = b.vy = b.vz = 0; b.power = 0; b.fold = 1; continue; }
      // up and away from the car, then a wide turn above the place, and down again when it is quiet
      const calm = gone > 16 + b.late * 5 && far > 130, a = b.late * 6.283, turn = gone * 0.42 + a * 0.12, out = Math.min(1, gone / 5), wide = 24 + (n % 5) * 3;
      if (calm) { tx = b.hx; ty = b.hy; tz = b.hz; const d = Math.hypot(tx - b.x, ty - b.y, tz - b.z); speed = Math.min(k.speed, 0.8 + d * 0.8); if (d < 0.35) { b.fold = Math.min(1, b.fold + dt * 4); b.x = tx; b.y = ty; b.z = tz; if (b.fold >= 1) down++; b.power = 0; b.pitch = b.bank = 0; continue; } }
      else { const fx = f.dx * Math.cos(turn) - f.dz * Math.sin(turn), fz = f.dz * Math.cos(turn) + f.dx * Math.sin(turn); tx = f.x + (f.dx * (1 - out) + fx * out) * wide * Math.min(1, 0.4 + gone * 0.4) + Math.cos(a) * 5; tz = f.z + (f.dz * (1 - out) + fz * out) * wide * Math.min(1, 0.4 + gone * 0.4) + Math.sin(a) * 5; ty = f.y + 9 + (n % 6) * 1.5 + Math.sin(gone * 0.8 + a) * 1.5; }
      power = gone < 2.5 ? 1.05 : 0.75; b.fold = Math.max(0, b.fold - dt * 5);
      const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, d = Math.hypot(dx, dy, dz) || 1, grip = Math.min(1, dt * 3.2); speed = calm ? speed : Math.min(k.speed * 1.1, d * 1.6 + 2); b.vx += (dx / d * speed - b.vx) * grip; b.vz += (dz / d * speed - b.vz) * grip; b.vy += ((gone < 1.6 ? 4.6 : Math.max(-3, Math.min(4, dy * 0.9))) - b.vy) * Math.min(1, dt * 5);
      tx = b.x + b.vx * dt; tz = b.z + b.vz * dt; ty = b.y + b.vy * dt; ty = Math.max(ty, calm ? ground.height(tx, tz) : ground.height(tx, tz) + Math.min(1.2, gone));
      if (car) { const vv = cvx * cvx + cvz * cvz, q = Math.max(0, Math.min(0.35, vv > 0.1 ? ((tx - cx) * cvx + (tz - cz) * cvz) / vv : 0)), gap = Math.hypot(tx - cx - cvx * q, tz - cz - cvz * q); if (gap < 4.5) ty = Math.max(ty, car.pos[1] + 3.4); } // never lower than this over a car
    }
    if (dt > 0) {
      const first = b.vx === 0 && b.vz === 0 && f.way !== 'rest' || Math.abs(tx - b.x) > 30, vx = first ? b.vx : (tx - b.x) / dt, vy = first ? 0 : (ty - b.y) / dt, vz = first ? b.vz : (tz - b.z) / dt, flat = Math.hypot(vx, vz), e = Math.min(1, dt * 6);
      if (flat > 0.4) { const yaw = Math.atan2(-vx, -vz), turn = wrap(yaw - b.yaw); b.yaw += first ? turn : turn * Math.min(1, dt * 9); const lean = Math.max(-0.95, Math.min(0.95, Math.atan(turn * 9 * flat / 9.81 * (f.way === 'rest' ? 0.5 : 1)))); b.bank += (lean - b.bank) * e; b.pitch += (Math.max(-0.5, Math.min(0.75, Math.atan2(vy, flat + 2))) - b.pitch) * e; }
      if (f.way !== 'rest') { b.vx = vx || 1e-3; b.vy = vy; b.vz = vz; }
      b.power += (power - b.power) * Math.min(1, dt * 5); b.beat = (b.beat + dt * 6.2832 * k.beat * (0.9 + 0.2 * b.late) * (f.t < 2.5 && f.way === 'rest' ? 1.35 : 1)) % 6.2832;
    }
    b.x = tx; b.y = ty; b.z = tz;
  }
  if (f.way === 'rest' && f.t > 0 && down === f.count) f.t = -1;
}

export interface Birds extends Drawable { load(stage: StageData, ground: Ground, roosts: Roost[], hides: Hides): void; update(dt: number, time: number, car: VehicleState | null, horn: boolean): void; readonly flocks: readonly Flock[]; readonly all: readonly Bird[] }
export function createBirds(r: Renderer): Birds {
  const g = r.g, programs = compileSurface(g, surface), meshes = new Map<string, Mesh>(), none: never[] = [], base = new Int32Array(8 * 8), count = new Int32Array(8 * 8), linear = (hex: string | null) => hex ? paint(hex).map(v => (v / 255) ** 2) : [0, 0, 0];
  let flocks: Flock[] = [], birds: Bird[] = [], kinds: string[] = [], ground: Ground | null = null, data = new Float32Array(STRIDE), tex: Tex | null = null; let looks: number[][] = [];
  return {
    get flocks() { return flocks.length ? flocks : none; }, get all() { return birds; },
    load(stage, gr, roosts, hides) {
      const made = flocksOf(stage, gr, roosts, hides); if (tex) g.freeTexture(tex); tex = null; ground = gr; flocks = made.flocks; birds = made.birds; kinds = [...new Set(flocks.map(f => f.kind))]; looks = kinds.map(k => linear(BIRDS[k].lining));
      for (const [k, m] of meshes) if (!kinds.includes(k)) { g.freeMesh(m); meshes.delete(k); } for (const k of kinds) if (!meshes.has(k)) meshes.set(k, uploadPart(g, birdPart(BIRDS[k])));
      if (birds.length) { data = new Float32Array(birds.length * STRIDE); tex = g.texture({ width: WIDTH, height: birds.length, format: 'rgba32f', filter: 'nearest', name: 'birds' }); }
    },
    update(dt, time, car, horn) {
      if (!tex || !ground) return; for (const f of flocks) fly(f, birds, ground, Math.min(dt, 0.1), time, car, horn, r.wind);
      for (let i = 0; i < birds.length; i++) { const b = birds[i], o = i * STRIDE; const jump = Math.abs(data[o] - b.x) + Math.abs(data[o + 1] - b.y) + Math.abs(data[o + 2] - b.z) > 12 || r.reset; if (!jump) data.copyWithin(o + TEXELS * 4, o, o + TEXELS * 4); data[o] = b.x; data[o + 1] = b.y + legsOf(b, i); data[o + 2] = b.z; data[o + 3] = b.yaw; data[o + 4] = b.pitch; data[o + 5] = b.bank; data[o + 6] = b.beat; data[o + 7] = b.fold; data[o + 8] = b.power; data[o + 9] = b.size; if (jump) data.copyWithin(o + TEXELS * 4, o, o + TEXELS * 4); }
      g.upload(tex, data);
    },
    collect(kind, index, view, ids) {
      if (!tex || kind === 'probe' || index > 1) return; const slot = (kind === 'main' ? 0 : 1 + index) * 8, c = view.pos, eye = r.view.pos;
      for (let k = 0; k < kinds.length; k++) { count[slot + k] = 0; base[slot + k] = ids.mark; const w = BIRDS[kinds[k]].half + 0.3, most = kind === 'main' ? 130 + w * 190 : 70; let n = 0;
        for (const f of flocks) { if (f.kind !== kinds[k] || (f.way === 'pass' && f.t < 0)) continue; for (let i = f.first; i < f.first + f.count; i++) { const b = birds[i], dx = b.x - eye[0], dy = b.y - eye[1], dz = b.z - eye[2]; if (dx * dx + dy * dy + dz * dz > most * most || !sphereVisible(view.planes, view.planeCount, b.x - c[0], b.y - c[1], b.z - c[2], w) || !ids.room(1)) continue; ids.push(i); n++; } }
        count[slot + k] = n; }
    },
    draw(pass, index, ids: IdList) {
      if (!tex || pass === 'probe' || index > 1) return; const slot = (pass === 'g' ? 0 : 1 + index) * 8; let p: ReturnType<typeof programs.g.use> | null = null;
      for (let k = 0; k < kinds.length; k++) { const n = count[slot + k]; if (!n) continue; const b = BIRDS[kinds[k]], l = looks[k]; if (!p) { p = programs[pass].use().t('uFlock', tex); g.cull('none'); } p.f('uWing', 0.07 * b.length, b.half * 0.42, b.lift, b.half).f('uHip', -0.05 * b.length, 0.16 * b.length, b.stand * b.length, b.length); if (pass === 'g') p.f('uLining', l[0], l[1], l[2], b.lining ? 1 : 0); ids.bind(p, base[slot + k]); g.draw(meshes.get(kinds[k])!, n); }
      if (p) g.cull('back');
    },
  };
  /** a standing bird stands on its legs */
  function legsOf(b: Bird, i: number) { if (b.fold <= 0) return 0; for (const f of flocks) if (i >= f.first && i < f.first + f.count) { const k = BIRDS[f.kind]; return b.fold * (k.legs + 0.05 * k.length) * b.size; } return 0; }
}
