import type { Device, Tex } from '../gl.ts';
import { jumpLength, type Spectator } from './crowd.ts';
import { gestures, mood } from './gestures.ts';
import { arm, begin, border, head, measure, place, Q, ROOT, sunk } from './hands.ts';
import { BACK, share } from './room.ts';

const BONES = 14;
const FRAME = ROOT + BONES * 8;
export const POSE_PREVIOUS = FRAME / 4;
export const POSE_WIDTH = POSE_PREVIOUS * 2;
export const POSE_STRIDE = POSE_WIDTH * 4;

/**
 * Where the joints of the twenty people are while their arms hang half out to the side, as they were modelled; written by
 * `art/props/people/make.py -- OUT --joints`. A row: y and z of hips and neck, then x y z of shoulder, elbow, wrist, hip, knee, ankle
 * (x = distance from the middle). Joints: 0 trunk, 1 head, 2 3 left arm, 4 5 right arm, 6 7 8 left leg, 9 10 11 right leg, 12 13 the hands.
 */
const ROW = 22;
const BODIES = [
  .990, .004, 1.582, -.027, .191, 1.436, -.020, .360, 1.243, -.020, .494, 1.116, -.208, .113, .960, .004, .156, .531, -.031, .197, .084, -.017,
  .893, -.018, 1.464, -.018, .161, 1.332, -.023, .325, 1.153, -.028, .440, 1.028, -.170, .099, .863, -.018, .140, .477, -.050, .173, .083, -.030,
  .971, .002, 1.557, -.025, .186, 1.415, -.017, .353, 1.229, -.021, .480, 1.108, -.200, .113, .941, .002, .154, .530, -.030, .190, .082, -.011,
  1.008, .004, 1.609, -.029, .195, 1.460, -.022, .368, 1.262, -.020, .505, 1.131, -.214, .114, .978, .004, .158, .536, -.032, .203, .086, -.020,
  .942, -.006, 1.508, -.030, .178, 1.361, -.017, .338, 1.180, -.016, .460, 1.064, -.187, .107, .912, -.006, .148, .504, -.055, .199, .085, -.016,
  .887, -.019, 1.452, -.027, .160, 1.321, -.032, .324, 1.147, -.039, .439, 1.025, -.183, .100, .858, -.019, .138, .475, -.049, .178, .085, -.029,
  .957, .003, 1.538, -.022, .182, 1.399, -.012, .345, 1.221, -.022, .465, 1.107, -.191, .116, .927, .003, .154, .535, -.028, .180, .080, -.003,
  .869, -.018, 1.424, -.017, .156, 1.295, -.021, .317, 1.121, -.026, .428, .998, -.161, .095, .839, -.018, .135, .467, -.049, .164, .081, -.032,
  1.014, .004, 1.618, -.028, .195, 1.468, -.021, .369, 1.270, -.020, .514, 1.129, -.231, .115, .984, .004, .158, .564, -.032, .215, .087, -.017,
  .865, -.020, 1.410, -.043, .157, 1.284, -.047, .317, 1.120, -.058, .430, 1.004, -.204, .099, .835, -.020, .132, .464, -.048, .183, .086, -.026,
  .932, -.029, 1.500, -.019, .162, 1.362, -.015, .330, 1.175, -.007, .453, 1.058, -.180, .103, .902, -.029, .151, .487, -.054, .194, .092, -.015,
  .948, .016, 1.525, -.020, .186, 1.381, -.008, .352, 1.193, -.009, .482, 1.071, -.192, .111, .918, .016, .153, .505, -.018, .188, .082, -.004,
  .911, -.019, 1.495, -.021, .165, 1.359, -.027, .332, 1.178, -.032, .449, 1.051, -.178, .101, .881, -.019, .143, .488, -.051, .179, .086, -.031,
  1.032, .004, 1.656, -.028, .199, 1.499, -.021, .376, 1.298, -.021, .514, 1.167, -.216, .118, 1.002, .004, .163, .556, -.032, .205, .088, -.016,
  .940, -.017, 1.509, -.024, .174, 1.365, -.017, .337, 1.182, -.013, .469, 1.058, -.197, .106, .910, -.017, .148, .519, -.053, .198, .085, -.015,
  .981, .004, 1.565, -.028, .190, 1.420, -.021, .358, 1.227, -.019, .491, 1.100, -.208, .111, .951, .004, .154, .522, -.032, .198, .084, -.019,
  .984, .004, 1.573, -.026, .189, 1.429, -.018, .357, 1.239, -.020, .488, 1.115, -.205, .114, .954, .004, .155, .532, -.030, .194, .083, -.014,
  .901, -.019, 1.477, -.022, .163, 1.343, -.027, .328, 1.165, -.033, .444, 1.039, -.177, .100, .871, -.019, .141, .482, -.050, .177, .085, -.030,
  .995, .004, 1.590, -.027, .192, 1.444, -.020, .362, 1.250, -.020, .496, 1.123, -.209, .114, .965, .004, .157, .535, -.031, .198, .085, -.016,
  .906, -.018, 1.486, -.019, .164, 1.352, -.025, .330, 1.171, -.029, .446, 1.044, -.173, .101, .876, -.018, .142, .485, -.050, .176, .085, -.031,
];
const STYLES = BODIES.length / ROW;
export function measurements(style: number) { return BODIES.slice(style * ROW, (style + 1) * ROW); }

measure(BODIES, ROW);

/**
 * A leg turns about its own length and its hip moves (ox, oz), but the foot stays on its place: how far forward and out to the right the leg
 * has to swing then is left in `swung` and `spread`, and in `reach` how far under its hip the foot is. It pointed that way (was) and does so
 * now (is), its shin turns on from there. Then its angles before, and the ways from hip to knee and from knee to foot.
 */
let swung = 0, spread = 0, reach = 0;
function plant(was: number, is: number, on: number, thigh: number, inward: number, shin: number, kx: number, ky: number, kz: number, fx: number, fy: number, fz: number, ox: number, oz: number) {
  const sb = Math.sin(shin), cb = Math.cos(shin), ct = Math.cos(thigh), tall = fz * sb - fy * cb - ky; let c = Math.cos(was), s = Math.sin(was);
  const wide = kx + fx + tall * Math.sin(inward), deep = kz + fy * sb + fz * cb, x = wide * c + deep * s - ox, z = (deep * c - wide * s) * ct - tall * Math.sin(thigh) - oz;
  c = Math.cos(on); s = Math.sin(on); const w = kx + fx * c + fz * s, d = kz + fy * sb + (fz * c - fx * s) * cb;
  c = Math.cos(is); s = Math.sin(is); const across = (x - d * s) / c, back = d * c - across * s;
  spread = Math.asin(Math.max(-1, Math.min(1, (across - w) / tall)));
  swung = Math.asin(Math.max(-1, Math.min(1, (back * ct - z) / tall)));
  reach = (tall * Math.cos(spread) - w * Math.sin(spread)) * Math.cos(swung) + back * Math.sin(swung);
}

/** A joint turned by three angles; x swings forward, z out to the right; the last three move the pivot. */
function bone(data: Float32Array, base: number, joint: number, parent: number, jx: number, jy: number, jz: number, x: number, y: number, z: number, ox = 0, oy = 0, oz = 0) {
  const cx = Math.cos(x * .5), sx = Math.sin(x * .5);
  const cy = y ? Math.cos(y * .5) : 1, sy = y ? Math.sin(y * .5) : 0;
  const cz = z ? Math.cos(z * .5) : 1, sz = z ? Math.sin(z * .5) : 0;
  Q[0] = sx * cy * cz + cx * sy * sz; Q[1] = cx * sy * cz - sx * cy * sz;
  Q[2] = cx * cy * sz + sx * sy * cz; Q[3] = cx * cy * cz - sx * sy * sz;
  place(data, base, joint, parent, jx, jy, jz, jx + ox, jy + oy, jz + oz);
}

/**
 * How far the clothes of the day reach, in metres: at the hips and at the waist to the side, at the belly and at the chest to the front, and the
 * opening of the right pocket. Without a tailor everybody is in shirtsleeves.
 */
export const FIT = 7;
export type Figures = Float32Array;
export const shirtsleeves: Figures = Float32Array.from({ length: STYLES * FIT }, (_, i) => {
  const b = Math.floor(i / FIT) * ROW, x = BODIES[b + 4];
  return [x + .045, x - .02, .165, .165, 0, 0, 0][i % FIT];
});

/** Their heads are larger for their size. */
export const child = (style: number) => style === 4 || style === 10 || style === 14;
export const flagged = (style: number) => style === 3 || style === 12;
export const horned = (style: number) => style === 8 || style === 15;

const ONE_ARM = 0, BOTH_ARMS = 1, CLAP = 2, FILM = 3, LEAN = 4, POINT = 5, HOP = 6;
/** What somebody does when the car comes: no two neighbours the same, and only one in four throws up both arms. */
function reaction(p: Spectator, q: number) {
  if (p.style >= 18) return FILM;
  if (p.style >= 16 || flagged(p.style) || horned(p.style)) return ONE_ARM;
  switch (p.act) {
    case 0: return ONE_ARM;
    case 1: return q < .8 ? CLAP : LEAN;
    case 2: return BOTH_ARMS;
    case 3: return FILM;
    case 4: return q < .7 ? BOTH_ARMS : HOP;
    default: return q < .35 ? POINT : q < .85 ? LEAN : HOP;
  }
}
/** What is in the right hand: 1 a telephone upright, 2 a flag, 3 a long lens, 4 a cup, 5 a telephone across, 6 an air horn, 7 a marshal's board. */
export function inHand(p: Spectator) {
  if (p.duty && p.duty.role !== 'starter') return 0;
  if (p.style >= 16) return p.style >= 18 ? 3 : 7;
  if (flagged(p.style)) return 2;
  if (horned(p.style)) return 6;
  const kind = reaction(p, p.phase * 53.71 % 1);
  return kind === FILM ? p.phase * 733.1 % 1 > .5 ? 5 : 1 : kind === LEAN ? 4 : 0;
}

/** How far somebody goes that way, with an arm beside or before the body. Behind it there is none. */
function bulk(p: Spectator, x: number, z: number, figures: Figures) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), back = x * s + z * c, o = p.style * FIT;
  const a = (x * c - z * s) * (figures[o + 1] + .10), b = back * (back > 0 ? BACK : figures[o + 3] + .10); return Math.sqrt(a * a + b * b) * p.scale;
}
/** How much of the way to somebody else is their own: what both like to have, unless one of them is too broad for that. The other one gets the rest. */
function half(p: Spectator, q: Spectator, x: number, z: number, d: number, figures: Figures) {
  const own = bulk(p, x, z, figures), its = bulk(q, -x, -z, figures), mine = share(p, x, z);
  return own + its > d ? d * own / (own + its) : Math.min(Math.max(d * mine / (mine + share(q, -x, -z)), own), d - its);
}
/** Tells the arms how much of the space between them and everybody next to them is theirs. The closer somebody squeezes past, the more an arm keeps to its own body. */
function neighbours(p: Spectator, people: readonly Spectator[], data: Float32Array, trunk: number, figures: Figures) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), qx = -data[trunk], qy = -data[trunk + 1], qz = -data[trunk + 2], qw = data[trunk + 3];
  for (let k = 0, n = p.near?.length ?? 0, m = n + (p.beside?.length ?? 0); k < m; k++) {
    const q = people[k < n ? p.near![k] : p.beside![k - n]]; let x = q.x - p.x, z = q.z - p.z; const d = Math.sqrt(x * x + z * z); if (d > 1.9 || d < .1 || Math.abs(q.y - p.y) > 1.2) continue;
    x /= d; z /= d; const a = x * c - z * s, b = x * s + z * c; // that way in their own axes, then in those of the trunk, which leans
    const tx = 2 * qy * b, ty = 2 * (qz * a - qx * b), tz = -2 * qy * a;
    border(a + qw * tx + qy * tz - qz * ty, qw * ty + qz * tx - qx * tz, b + qw * tz + qx * ty - qy * tx,
      half(p, q, x, z, d, figures) / p.scale - a * data[trunk + 4] - b * data[trunk + 6], Math.max(.03, Math.min(.10, .60 - 2 * d / (p.scale + q.scale))));
  }
}

/** How fast the upper body turns on the hips at most, in radians a second. */
const TWIST = 4;
/** How wide the mouth opens for it. */
const SHOUT = [.8, 1, .45, .12, .2, .65, 1];

/** Each person's own small memory sits in the unused fourth numbers of the arm joints: since when they are excited, how much, and the last time. */
const MOUTH = ROOT + 1 * 8 + 7, SINCE = ROOT + 2 * 8 + 7, LEVEL = ROOT + 3 * 8 + 7, LAST = ROOT + 4 * 8 + 7;

export function writePose(data: Float32Array, id: number, p: Spectator, time: number, reset: boolean, figures = shirtsleeves, people?: readonly Spectator[]) {
  const base = id * POSE_STRIDE, style = p.style % STYLES, B = style * ROW;
  if (!reset) data.copyWithin(base + FRAME, base, base + FRAME);
  const gait = Math.min(1, p.speed / 1.33), run = Math.min(1, Math.max(0, (p.speed - 1.4) / 3.7));
  const walk = gait * (1 - run), still = 1 - gait;
  // The leap out of the way is for everybody; when they jump for joy, some go high, some a little and most stay on the ground.
  const flight = p.jump > 0 ? Math.sin(Math.min(1, p.jump / jumpLength(p.phase)) * Math.PI) : 0, fleeing = p.escaping || p.hold > 0;
  const bouncy = p.phase * 211.3 % 1, jump = fleeing ? flight : flight * (p.style > 15 ? 0 : bouncy > .75 ? .9 : bouncy > .4 ? .3 : 0);
  const knee = p.duty ? p.duty.bend : p.style === 19 ? still : p.sat ? still * Math.max(0, 1 - p.look * 1.5 - 3 * jump) : p.duck ? still * Math.max(0, Math.min(1, (.54 - p.duck) * 8, p.duck * 5)) : 0;
  const stride = p.stride + p.phase * 6.28;
  const step = Math.sin(stride), bounce = Math.abs(Math.cos(stride));
  // a few numbers of their own for everybody: which leg carries, how they stand, what the hands do while nothing happens
  const own = p.phase * 97.31 % 1, own2 = p.phase * 41.77 % 1, own3 = p.phase * 733.1 % 1, own4 = p.phase * 53.71 % 1;
  // Excitement: everybody starts at a moment of their own, holds it for a time of their own, takes a breath and starts again.
  const kind = reaction(p, own4), awake = p.look > .1 || p.jump !== 0 && !p.escaping, hold = 1.1 + 2.7 * own3, pause = kind === FILM ? 0 : .5 + 1.5 * own2;
  let since = data[base + SINCE], level = data[base + LEVEL]; // since < 0: nothing going on
  if (reset) since = awake ? time - 6 * own4 : -1;
  else if (!awake) since = -1;
  else if (since < 0) since = time;
  const into = since < 0 ? -1 : time - since - 1.2 * own, want = into < 0 ? 0 : into % (hold + pause) < hold ? 1 : .12;
  const passed = reset ? 9 : Math.max(0, time - data[base + LAST]), pace = passed * (1.3 + 1.1 * own2);
  level = reset ? want : level + Math.max(-pace, Math.min(pace, want - level));
  data[base + SINCE] = since; data[base + LEVEL] = level; data[base + LAST] = time;
  level *= level * (3 - 2 * level); // arms neither start nor stop with a jerk
  const swing = time * (2.0 + p.phase * .7) + p.phase * 17.4;
  const wave = Math.sin(swing * 2.85), sway = Math.sin(swing * .7), breath = Math.sin(swing * .9);
  const thrill = level * (.45 + .55 * p.look) * still;
  // The leap out of the way spreads the arms.
  const leap = fleeing ? jump : 0, joy = jump - leap;
  const m = mood, clap = kind === CLAP || kind === HOP && own <= .5;
  m.has = inHand(p); m.own = own; m.own2 = own2; m.own3 = own3; m.swing = swing; m.wave = wave; m.sway = sway; m.level = level; m.step = step;
  m.still = still; m.walk = walk; m.run = run; m.leap = leap; m.joy = joy; m.thrill = thrill;
  m.film = kind === FILM ? m.has === 3 ? Math.max(0, 1 - 2 * gait) : 1 : 0; m.clap = clap ? Math.min(1, thrill * 1.3) : 0; m.point = kind === POINT ? thrill : 0; m.one = kind === ONE_ARM ? thrill : 0;
  m.both = kind === BOTH_ARMS || kind === HOP && !clap ? thrill : 0;
  const leaning = (kind === LEAN ? .36 : .04) * thrill;
  const idle = m.idle = still * (1 - jump) * (1 - knee), bears = own < .5 ? -1 : 1;
  const hipShift = bears * (.018 + .028 * own2 + .006 * sway) * idle;

  data[base] = p.x;
  const down = sunk(style, knee);
  data[base + 1] = p.y - down * p.scale + (jump * (.23 + .12 * p.phase) + bounce * (.023 * walk + .052 * run)) * p.scale;
  data[base + 2] = p.z;
  data[base + 3] = p.yaw;
  const pelvisY = BODIES[B], pelvisZ = BODIES[B + 1];
  // Who looks to the side turns the chest too, most of all with something before the eyes: then both arms reach it. But never all of a sudden, not even to run.
  const loose = .06 * sway * idle + .10 * step * gait + (own3 - .5) * .22 * idle, was = 2 * Math.atan2(data[base + ROOT + 1], data[base + ROOT + 3]);
  const twist = Math.max(was - TWIST * passed, Math.min(was + TWIST * passed, loose + p.head * (kind === FILM ? .55 : .2) * still)) - loose; m.head = p.head - twist;
  bone(data, base, 0, -1, 0, pelvisY, pelvisZ, -.20 * run - .04 * walk - .12 * jump - leaning + knee * .11 + .012 * breath, loose + twist,
    -bears * (.03 + .035 * own2) * idle + .012 * sway * idle, hipShift);
  bone(data, base, 1, 0, 0, BODIES[B + 2], BODIES[B + 3], .06 * p.look + .10 * run - .10 * knee + .8 * leaning - .04 * breath * idle + .14 * joy + .05 * m.both, m.head - (own3 - .5) * .22 * idle,
    bears * .05 * idle + .035 * sway * idle);

  head(Q, BODIES[B + 2], BODIES[B + 3], child(style) ? 1.13 : 1);
  begin(passed, style, figures[style * FIT + 1], figures[style * FIT + 3], figures[style * FIT], pelvisY); if (people) neighbours(p, people, data, base + ROOT, figures);
  gestures(p, style, figures, style * FIT, BODIES[B], BODIES[B + 2]);
  const first = m.has ? 1 : 0; arm(data, base, style, first); gestures.together(style); arm(data, base, style, 1 - first);

  // The mouth: open for a shout, now and then a few words to a neighbour.
  const words = Math.max(0, Math.sin(swing * .31 + own * 40) - .55) * idle * (1 - level) * (p.style > 15 ? .3 : .9);
  data[base + MOUTH] = Math.min(1, SHOUT[kind] * thrill * (.72 + .28 * Math.sin(swing * 2.3 + own2 * 9)) + words * Math.abs(Math.sin(swing * 3.7)) + leap * .8);

  // Legs: the feet, and a knee on the ground, stay where they are while the hips move over the leg that carries, and while they turn with the chest.
  const hipX = BODIES[B + 13], hipY = BODIES[B + 14], hipZ = BODIES[B + 15], kneeX = BODIES[B + 16], kneeY = BODIES[B + 17], kneeZ = BODIES[B + 18], footX = BODIES[B + 19], footY = BODIES[B + 20], footZ = BODIES[B + 21];
  const strideLength = .42 * walk + .89 * run, ct = Math.cos(twist), st = Math.sin(twist), up = 1 - knee, turn = twist * up;
  // Whoever kneels has one knee on the ground and a foot in front of it. That thigh swings along a little, or it would come out through the coat.
  for (let side = 0; side < 2; side++) {
    const s = side ? 1 : -1, j = 6 + side * 3, forward = side ? -step : step, rests = s === bears ? 0 : idle;
    const aside = s * hipX * (ct - 1) + (hipZ - pelvisZ) * st + hipShift, behind = (hipZ - pelvisZ) * (ct - 1) - s * hipX * st;
    const lean = behind / (side ? kneeY - footY : hipY - kneeY), veer = side ? .3 * twist * knee : 0;
    const shin = -Math.max(0, side ? step : -step) * (.60 * walk + 1.14 * run) - (side ? .41 : .56) * jump - (side ? .88 - 2.02 * lean : 1.16 + lean) * knee - rests * (.16 + .20 * own) - .05 * idle;
    const thigh = forward * strideLength + (side ? .13 : .43) * jump + (side ? 1.48 - .73 * lean : lean - .38) * knee + rests * (.10 + .16 * own) + .025 * idle, inward = -s * (.075 - .05 * own3 * idle - rests * .07 * own2);
    const aim = (side ? -1 : 1) * (.06 + rests * .22 * own2); swung = thigh; spread = inward; reach = hipY - footY;
    if (still * up > 0 && (turn || hipShift)) {
      plant(aim, aim + .9 * turn, -.4 * turn, thigh, inward, shin, s * (kneeX - hipX), kneeY - hipY, kneeZ - hipZ, s * (footX - kneeX), footY - kneeY, footZ - kneeZ, aside, behind);
      swung = thigh + (swung - thigh) * still * up; spread = inward + (spread - inward) * still * up;
    }
    // The hip of the leg that rests sinks until its foot is on the ground, and so does the one over the knee.
    const low = knee && !side ? thigh - lean * knee : thigh, sinks = (reach - hipY + footY + down) * idle + (hipY - kneeY) * (Math.cos(thigh) - Math.cos(low)) + (kneeZ - hipZ) * (Math.sin(thigh) - Math.sin(low));
    bone(data, base, j, -1, s * hipX, hipY, hipZ, swung, aim + .9 * turn + veer, spread, aside, sinks, behind);
    bone(data, base, j + 1, j, s * kneeX, kneeY, kneeZ, shin, -.4 * turn, -.6 * veer);
    bone(data, base, j + 2, j + 1, s * footX, footY, footZ, -(swung + shin) * (rests ? 1 : .62 + knee * .38), -.5 * turn - veer, .6 * veer - spread * .8);
  }
  if (reset) data.copyWithin(base + FRAME, base, base + FRAME);
}

/** One row per spectator. The picture is collected before the shadows, so the first view sets the pace. */
export class Poses {
  readonly data: Float32Array;
  private readonly rows: Float32Array[];
  private readonly seen: Uint32Array;
  private readonly posed: Float64Array;
  private readonly moved: Uint8Array;
  private readonly bounds: { y: number; height: number };
  private readonly dirty: Uint8Array;
  private frame = 1; private time = 0;
  constructor(private people: Spectator[], private figures = shirtsleeves) {
    const n = people.length;
    this.data = new Float32Array(POSE_STRIDE * Math.max(1, n));
    this.seen = new Uint32Array(n); this.posed = new Float64Array(n); this.moved = new Uint8Array(n);
    // Start the upload on a multiple of 64 rows to need only a few views, all made here.
    this.rows = Array.from({ length: Math.ceil(n / 64) }, (_, i) => this.data.subarray(i * 64 * POSE_STRIDE));
    this.dirty = new Uint8Array(this.rows.length); this.bounds = { y: 0, height: 0 };
  }
  begin(time: number) { this.frame++; this.time = time; }
  show(i: number, hz: number, main: boolean, cut: boolean) {
    if (this.seen[i] === this.frame) return;
    // A shadow map can go several pictures between turns. That is not a camera cut.
    const p = this.people[i], reset = cut || !this.seen[i] || main && this.seen[i] + 1 !== this.frame;
    this.seen[i] = this.frame;
    // Stagger the smaller figures by their own phase. Never hold a leap or a duck.
    if (reset || p.escaping || p.hold || p.jump || p.duck || p.speed > .01
      || Math.floor(this.time * hz + p.phase) !== Math.floor(this.posed[i] * hz + p.phase)) {
      writePose(this.data, i, p, this.time, reset, this.figures, this.people);
      this.posed[i] = this.time; this.moved[i] = 1;
    } else {
      if (!main || !this.moved[i]) return;
      // A held pose has no motion in the picture. The shadow only reads the current pose.
      const base = i * POSE_STRIDE;
      this.data.copyWithin(base + FRAME, base, base + FRAME);
      this.moved[i] = 0;
    }
    this.dirty[i >> 6] = 1;
  }
  upload(g: Device, texture: Tex) {
    // Two neighbours on the road can have a thousand rows of empty space between them.
    for (let i = 0; i < this.dirty.length; i++) if (this.dirty[i]) {
      const start = i;
      while (this.dirty[i + 1] || this.dirty[i + 2]) i++;
      this.bounds.y = start * 64; this.bounds.height = Math.min(this.people.length, (i + 1) * 64) - this.bounds.y;
      g.upload(texture, this.rows[start], this.bounds);
      this.dirty.fill(0, start, i + 1);
    }
  }
}
