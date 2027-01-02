/** Short competition shells. The road car's glasshouse sits between separate, much wider wings. */
import { mkdirSync } from 'node:fs';
import { makerOf } from '../../src/shared/privateer/makers.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { Press, type V, type UV, X, Y, Z, mul, plus, steps, mix } from './press.ts';
import { Shell, type Drawing, body, black, chrome, dark, lamps, sides, tag, wheelTrim } from './touring.ts';
import { running, cockpit } from './fittings.ts';
import { hide } from './cabin.ts';

const { abs, min, max, cos, sin, PI } = Math;
export const clamp = (t: number) => min(1, max(0, t));
export const plan: UV = ([x, , z]) => [.5 + z * .189, .814 - x * .196];
export const side = (s: number): UV => ([, y, z]) => [.5 - s * .189 * z, (s > 0 ? .305 : .617) - (y - .16) * .18];
export const front = mul(Z, -1);
// The clay pass stops before printing the metalwork.
export const fittings = process.argv.includes('--clay') ? dark : 'fittings';

/** A silvered dish, a black sleeve around the bulb and a pressed glass face. Only the
 * bulb lights up. The rest of the bowl catches the road and sky, even in daylight. */
export function optic(p: Press, name: string, at: V, axis: V, r: number, material = 'lamp_head', projector = false, amber = false) {
  const count = p.count(28, 14, 8);
  const turn = (mat: string, rows: number[][], shade = 1) =>
    p.lathe(name, mat, at, axis, rows.map(([z, x]) => [z * r, x * r]), count,
      amber && mat === chrome ? () => [.3125, .875] : undefined, shade);
  turn(chrome, [[-.108, 1.06], [.057, 1.06], [.102, 1], [.075, .94]]);
  if (p.lod === 2) {
    turn('lamp_reflector', [[.073, .96], [-.08, .45]]);
    turn(material, [[-.08, .45], [.046, .001]]);
    return;
  }
  turn(black, [[.078, .968], [.069, .895], [-.04, .88]]);
  if (projector) {
    turn(dark, [[.06, .904], [-.084, .707], [-.091, .492]]);
    turn('lamp_reflector', [[-.05, .688], [.078, .64], [.089, .534], [.012, .487]]);
    turn(material, [[.014, .5], [.082, .426], [.115, .252], [.122, .001]], .46);
  } else {
    turn(amber ? chrome : 'lamp_reflector', [[.062, .904], [-.082, .836], [-.215, .69], [-.319, .458], [-.364, .227]], .82);
    turn(dark, [[-.365, .231], [-.182, .227], [-.137, .187]]);
    turn(material, [[-.145, .199], [-.02, .207], [.045, .152], [.067, .001]]);
    if (!p.lod) turn(chrome, [[-.05, .225], [-.016, .225], [-.016, .202]]);
  }
  turn('lamp_glass', [[.079, .942], [.143, .676], [.18, .352], [.188, .001]]);
}

/** A free-standing headlamp. Keep the barrel with the mudguard on a car where it steers. */
export function headlamp(p: Press, name: string, at: V, r: number, projector = false) {
  p.lathe(name, black, at, front, [[-1.35 * r, .002], [-1.18 * r, .56 * r], [-.68 * r, r], [-.1 * r, r]], p.count(24, 12, 8));
  optic(p, name, at, front, r * .94, 'lamp_head', projector);
}

/** A little beehive lens on the exposed mudguard. The coloured glass has two
 * raised rings and a metal band that returns to the black rubber pad. */
export function tailLight(p: Press, at: V, r: number, mat: string, band = chrome) {
  const n = p.count(20, 12, 8);
  const turn = (material: string, profile: number[][]) =>
    p.lathe(lamps, material, at, Z, profile.map(([z, a]) => [z * r, a * r]), n);
  turn(black, [[-.64, .96], [.08, 1], [.1, .9]]);
  turn(band, [[-.03, 1.02], [.139, 1], [.182, .879]]);
  turn(mat, p.lod ? [[.148, .887], [.38, .743], [.493, .001]] :
    [[.148, .887], [.369, .838], [.32, .762], [.457, .642], [.41, .576], [.48, .459], [.493, .001]]);
  if (!p.lod) turn('lamp_glass', [[.17, .92], [.391, .838], [.511, .529], [.534, .001]]);
}

type Wheel = Pick<Drawing, 'id' | 'spokes' | 'pressed' | 'ring' | 'wheelLip' | 'dish' | 'vane' | 'sweep'>;
/** Use the tourer's cast vanes and stamped centres except where a spun hubcap
 * covers them. Scale along the spindle separately, as for the spokes. */
function dressWheels(p: Press, gear: Wheel, cap = 0) {
  if (p.lod === 2) return;
  const { id, spokes, pressed, ring, wheelLip } = gear;
  const { radius, tyre } = CAR_SPEC[id], r = radius / .3, w = tyre / .1;
  if (!cap) wheelTrim(p, CAR_SPEC[id], gear);
  for (const [key, wheel] of p.nodes) if (key.startsWith('wheel_')) {
    const at = wheel.translation, axis = mul(X, Math.sign(at[0])), n = p.count(48, 26, 16);
    const turn = (mat: string, rows: number[][]) =>
      p.lathe(key, mat, at, axis, rows.map(([x, y]) => [x * w, y * r]), n);
    if (cap) turn(wheelLip ?? chrome, [[.094, .178], [.097, .177], [.097, .172], [.093, .17]]);
    if (ring) turn(ring, [[.098, .18], [.099, .178], [.099, .175]]);
    if (p.lod) continue;
    if (cap) p.lathe(key, 'plate', at, axis, [[cap, .022], [cap + .001, .0001]], 16,
      ([, y, z]) => [.625 - Math.sign(at[0]) * (z - at[2]) * 4.3, .625 - (y - at[1]) * 4.3]);
    if (spokes && !pressed) {
      // Machined tracks and the drilled outer row show through the spokes.
      turn(dark, [[-.016, .135], [-.016, .133]]);
      turn(dark, [[-.016, .079], [-.016, .076]]);
      for (const a of steps(18, 0, 2 * PI).slice(1)) {
        const hole = plus(at, [0, .121 * r * cos(a), .121 * r * sin(a)]);
        p.lathe(key, black, hole, axis, [[-.015 * w, .004], [-.015 * w, .0001]], 5);
      }
    }
    turn(dark, [[.084, .163], [.082, .162], [.074, .161]]);
    const valve = plus(at, [0, -.147 * r, .064 * r]);
    p.lathe(key, black, valve, axis, [[.062 * w, .005], [.095 * w, .006], [.097 * w, .001]], 6);
    p.lathe(key, chrome, valve, axis, [[.087 * w, .006], [.092 * w, .006]], 6);
  }
}
const enamel: UV = (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024];

/** Continue the shoulder webbing from the slots in the shell down to the lap buckle.
 * On open tubs both seats are scaled to the driver's reach, including the tandem. */
function upholstery(p: Press, seats: V[], d: Pick<Drawing, 'id' | 'cabin'> & { scale?: number }) {
  if (p.lod) return;
  const inside = 'interior', open = d.scale !== undefined, scale = d.scale ?? 1;
  const upright = ['hedgefund', 'halfstep', 'pietrisco', 'highc', 'bousculade'].includes(d.id);
  const ribs = upright ? 5 : open ? 6 : 4, edge = [-1, -.8, 0, .8, 1];
  const pleat = (u: number, t: number) => (1 - u ** 4) * sin((upright ? .5 + .5 * u : t) * PI * ribs) ** 2;
  for (const seat of seats) {
    const at = (x: number, y: number, z: number) => plus(seat, [x, y, z], scale);
    const cloth = (u: number, t: number) => {
      const y = -.574 + .409 * t;
      const z = (open ? .225 : .2) + .192 * (y + .31);
      return at(u * .137, y, z - .007 - .016 * pleat(u, t));
    };
    const across = upright ? steps(4 * ribs, -1, 1) : edge, along = upright ? 4 : ribs * 4;
    p.skin(inside, inside, across, along, cloth, front, hide('seat'));
    // The empty buckets in the showroom expose the squab, the piping and the
    // little separate head cushion. Follow the 0.19 radian rake of the shell.
    const cushion = (u: number, t: number) => at(.151 * u, (open ? -.646 : -.6) + .011 * pleat(u, t), -.248 + .335 * t);
    const head = open ? .026 : (d.cabin?.head ?? 1.093) - 1.075;
    const pad = (u: number, v: number) => {
      const w = .116 - .013 * v ** 4, h = v * (.078 - .012 * u ** 4);
      const z = (open ? -.054 : -.065) - .009 * (1 - u ** 4) * (1 - v ** 4);
      return at(w * u, head + cos(.19) * h - sin(.19) * z, .343 + sin(.19) * h + cos(.19) * z);
    };
    p.skin(inside, inside, across, along, cushion, Y, hide('seat'));
    p.skin(inside, inside, edge, edge, pad, front, hide('seat'));
    if (!open) p.skin(inside, inside, edge, [-.25, .024], (u, v) => plus(pad(u, v), front, .002), front, hide('edge'));
    for (const s of sides) {
      const seam = [.89 * s, .937 * s];
      p.skin(inside, inside, seam, along, (u, v) => plus(cushion(u, v), Y, .001), Y, hide('stitch'));
      p.skin(inside, inside, edge, seam, (u, v) => plus(pad(u, v), front, .001), front, hide('stitch'));
      p.skin(inside, inside, [.933 * s, .964 * s], along, (u, t) => plus(cloth(u, t), Z, -.001), front, hide('stitch'));
      const top = open ? at(.104 * s, -.216, .142) : at(.086 * s, -.083, .1875);
      const buckle = at(.029 * s, -.569, .034);
      const belt = (u: number, t: number) => plus(mix(top, buckle, t),
        [.025 * u + s * .016 * sin(t * PI), 0, -.031 * sin(t * PI) - .003 * (1 - u ** 2)], scale);
      p.skin(inside, 'harness', [-1, 0, 1], 6, belt, front);
      for (const t of [.14, .206, .477]) p.skin(inside, inside, [-1, 0, 1], [t, t + .036],
        (u, v) => plus(belt(u, v), Z, -.002), front, hide(t === .477 ? 4 : 'edge'));
      p.skin(inside, 'harness', [-1, 1], 3, (u, t) => plus(mix(at(.199 * s, -.624, .056), buckle, t),
        [0, u * .022, -.021 * sin(t * PI)], scale), front);
    }
    const hub = at(0, -.569, .034);
    p.lathe(inside, inside, hub, front, [[-.008, .041], [.012, .041], [.015, .033], [.015, .001]], 12, hide(4));
    p.box(inside, inside, plus(hub, front, .017), [.049, .021, .011], .004, hide(1));
  }
}

export function openTrim(p: Press, d: Wheel & { scale: number; passenger?: V; pods: V[] }) {
  const { eye } = CAR_SPEC[d.id];
  dressWheels(p, d);
  upholstery(p, [eye, d.passenger ?? [-eye[0], eye[1], eye[2]]], d);
  if (p.lod) return;
  // A removable stone guard in front of the standard open-car spot.
  for (const [x, y, z] of d.pods) for (const s of sides) {
    const name = 'lamp_pod', at: V = [s * x, y, z];
    p.lathe(name, dark, at, front, [[0, .064], [.014, .063], [.016, .057]], 18);
    for (const h of [-.036, 0, .036]) {
      const dx = h ? .047 : .059;
      p.tube(name, dark, plus(at, [-dx, h, -.016]), plus(at, [dx, h, -.016]), .003, 5);
    }
  }
}

/** Wire cloth at the back of the mouth. Keep the pitch about the same on small and large intakes. */
export const wire = (centre: number, flank = false): UV =>
  ([x, y, z]) => [.5 + (flank ? z : x) * .48, .3125 + (centre - y) * .96];

/** The name is stamped on a removable, dark enamel strip, even on a road car. */
export function nameplate(p: Press, node: string, at: V, w: number, h: number) {
  p.box(node, dark, plus(at, Z, -.009), [w + .009, h + .009, .016], p.lod ? 0 : .005);
  p.skin(node, fittings, 1, 1, (u, v) => plus(at, [(u - .5) * w, (.5 - v) * h, 0]), Z,
    (_, u, v) => [(12 + 488 * u) / 512, (180 + 64 * v) / 256]);
}

/** Linear colour, roughness, metalness. The road wheels are fitted before the competition paint. */
type Finish = [number, number, number, number, number];

export interface Profile extends Omit<Drawing, 'finish'> {
  wheels: { works: Finish; road: Finish };
  lenses?: V; searchlight?: V; hub?: number; projector?: boolean;
  mirrors?: 'round' | 'tall' | 'swept';
  width: (z: number) => number;
  /** Extra half-width of a wing below the window, in metres. */
  flare: (z: number, below: number) => number;
  finish: (p: Press, car: Sport) => void;
}

export class Sport extends Shell {
  constructor(readonly shape: Profile) { super({ ...shape, finish: p => shape.finish(p, this) }); }
  width(z: number) { return this.shape.width(z); }
  flank(s: number, z: number, y: number): V {
    const h = max(0, this.d.waist(z) - y);
    return [s * (this.width(z) + this.tuck(h) + this.shape.flare(z, h)), y, z];
  }
  // Keep the original breakaway pivot at the waist, whichever casting it carries.
  mirror(p: Press, s: number) {
    const name = 'mirror_' + tag(s), node = p.node(name), foot = node.translation;
    foot[0] = s * (max(...[0, .02, .037].map(h => this.flank(1, foot[2], foot[1] - h)[0])) - .006);
    const shape = this.shape.mirrors;
    if (!shape) return;
    node.parts.length = 0;
    const axis = mul(X, s), n = p.count(24, 12, 8);
    p.lathe(name, black, foot, axis, [[0, .037], [.016, .035], [.022, .018], [.023, .001]], n / 2);
    if (shape === 'round') {
      const centre = plus(foot, [s * .114, .075, -.064]);
      p.tube(name, chrome, foot, centre, .011, 7);
      p.lathe(name, chrome, centre, Z, [[-.092, .001], [-.079, .034], [-.043, .061], [.006, .064], [.009, .056]], n);
      p.lathe(name, 'mirror', centre, Z, [[.007, .056], [.008, .001]], n);
    } else if (shape === 'tall') {
      const centre = plus(foot, [s * .178, .091, -.017]);
      for (const y of [-.087, .078]) p.tube(name, chrome, foot, plus(centre, Y, y), .013, 7);
      p.box(name, black, centre, [.174, .232, .097], p.lod ? 0 : .027);
      for (const [y, h] of [[.032, .136], [-.073, .054]])
        p.box(name, 'mirror', plus(centre, [0, y, .049]), [.145, h, .005], p.lod ? 0 : .002);
      if (!p.lod) p.box(name, chrome, plus(centre, Y, -.037), [.177, .012, .104], .005);
    } else {
      const centre = plus(foot, [s * .143, .079, -.025]);
      p.tube(name, dark, foot, centre, .019, 8);
      const arc = steps(n, 0, 2 * PI);
      const at = (a: number, r: number, z: number) => plus(centre, [s * .111 * r * cos(a),
        .054 * r * sin(a) + .013 * r * cos(a), z + .019 * r * cos(a)]);
      // A small island above the side charts keeps the covers in plain body colour.
      p.skin(name, 'paint', arc, [.002, .38, .72, .94, 1], (a, r) => at(a, r, -.068 + .097 * r ** 3),
        a => [s * cos(a), sin(a), -.48], (_, a, r) => [.078 + .026 * s + .038 * a / (2 * PI), .016 + .028 * r], 1, true);
      p.skin(name, black, arc, [0, 1], (a, t) => at(a, 1 - .123 * t, .029 + .017 * t),
        a => [s * cos(a), sin(a), .63], undefined, 1, true);
      p.skin(name, 'mirror', arc, [.002, .878], (a, r) => at(a, r, .046), Z);
    }
  }
  ends(p: Press) {
    super.ends(p);
    // The narrow name strip beside the saloon's plate collides with the wraparound
    // tail lights here. Put a wider enamel strip below the registration instead.
    const node = p.node('bootlid');
    node.parts = node.parts.filter(piece => piece.material !== 'plate' || piece.uv![1] < .7);
    const y = this.d.seams[1] + .046, w = min(.447, .213 + this.spec.name.length * .023);
    nameplate(p, 'bootlid', this.tail(0, y, .024), w, .055);
  }

  // Enamel cut with the very same die as the sign in the showroom.
  badge(p: Press, y: number, depth: number, width = .091, x = 0) {
    const at: V = [x, y, this.d.nose - depth];
    p.box(body, chrome, at, [width, width, .018], .007);
    p.skin(body, 'plate', 1, 1, (u, v) => plus(at, [(width - .009) * (.5 - u), (width - .009) * (.5 - v), -.01]), front, enamel);
  }
  // Follow the seam already pressed into the left quarter. A fast-fill
  // socket sits on the box wing itself or on a collar through the arch.
  filler(p: Press, mount?: V | 'arch') {
    if (p.lod) return;
    const { d } = this, z = d.back ? this.rear - .244 : 1.393, y = .84 * d.waist(z) + .16 * d.base;
    let flat: V | undefined;
    if (mount === 'arch') {
      flat = [-this.half, y, z];
      p.lathe(body, black, flat, mul(X, -1), [[-.055, .078], [.002, .073], [.005, .067], [.005, .001]], 24);
    } else flat = mount;
    const point = (a: number, r: number, h: number) => {
      const u = r * cos(a), v = r * sin(a);
      return flat ? plus(flat, [-h, v, u]) : plus(this.flank(-1, z + u, y + v), X, -h);
    };
    const ring = (mat: string, profile: number[][]) => p.skin(body, mat, steps(28, 0, 2 * PI), profile.map((_, i) => i),
      (a, i) => point(a, profile[i][0], profile[i][1]), mul(X, -1), undefined, 1, true);
    ring(black, [[.062, .006], [.056, .009], [.001, .01]]);
    ring(chrome, [[.059, .009], [.057, .014], [.042, .014], [.039, .011]]);
    for (const a of steps(6, 0, 2 * PI).slice(1))
      p.tube(body, dark, point(a, .05, .013), point(a, .05, .016), .0045, 6, true);
    if (flat) ring(dark, [[.03, .011], [.028, .017], [.019, .017], [.017, .011]]);
    else {
      ring(chrome, [[.037, .012], [.036, .023], [.032, .026], [.001, .028]]);
      p.tube(body, dark, point(0, -.034, .029), point(0, .034, .029), .007, 7, true);
    }
  }
  // A separate rubber boot, flush with the rim at the front and tucked into the pressing behind it.
  light(p: Press, at: V, r: number, axis = front, mat = 'lamp_head', name = lamps) {
    const n = p.count(24, 12, 8);
    p.lathe(name, black, at, axis, [[-r, .93 * r], [-.18 * r, 1.1 * r], [.04 * r, 1.1 * r], [.06 * r, .96 * r]], n);
    if (mat !== 'lamp_indicator') optic(p, name, at, axis, .955 * r, mat, this.shape.projector, mat === 'lamp_drive' && !!this.shape.lenses);
    else {
      p.lathe(name, chrome, at, axis, [[0, r], [.113 * r, r], [.122 * r, .87 * r]], n);
      p.lathe(name, mat, at, axis, [[.1 * r, .89 * r], [.32 * r, .81 * r], [.392 * r, .001]], n);
    }
  }
  pod(p: Press, at: V) {
    const name = 'lamp_pod', k = this.d.podScale ?? 1, n = p.count(24, 12, 8);
    p.lathe(name, this.d.podShell ?? black, at, front, [[-.137, .001], [-.123, .051], [-.073, .088], [-.013, .095], [0, .093]]
      .map(([z, r]) => [k * z, k * r]), n);
    optic(p, name, at, front, .087 * k, 'lamp_drive', false, !!this.shape.lenses);
    const shoe = plus(at, [0, -.112 * k, .078 * k]);
    p.tube(name, black, shoe, plus(at, [0, -.075 * k, .053 * k]), .021 * k, 7);      // no further than the shell, or it would stand in the bowl
    if (!p.lod) {
      p.lathe(name, dark, at, front, [[-.028 * k, .096 * k], [-.021 * k, .096 * k]], n);
      p.tube(name, chrome, plus(shoe, X, -.026), plus(shoe, X, .026), .01, 6, true);
    }
  }
  // The edge of a moulded lens returns to its gasket. Give the reflector a darker lip,
  // then a series of shallow steps behind the glass where each section meets the next.
  lens(p: Press, f: number, s: number, a: number, b: number, line: (u: number) => number, h: (u: number) => number,
    mat: string, depth: number, count = p.count(12, 7, 5)) {
    if (!['lamp_indicator', 'lamp_reverse', 'lamp_tail', 'lamp_brake'].includes(mat) || p.lod === 2)
      return super.lens(p, f, s, a, b, line, h, mat, depth, count);
    const point = (u: number, v: number, rise: number) =>
      this.face(f, s * (a + (b - a) * u), line(u) + h(u) * v, depth + rise);
    const face = (u: number, v: number) => point(u, v, .011 - .007 * v ** 4 - .004 * (2 * u - 1) ** 8);
    p.skin(lamps, mat, count, [-1, -.81, 0, .81, 1], face, mul(Z, f));
    for (const q of sides) {
      p.skin(lamps, dark, count, 1, (u, t) => mix(face(u, q), point(u, q, -.014), t), mul(Y, q), undefined, .64);
      const edge = (q + 1) / 2;
      p.skin(lamps, dark, [-1, -.81, 0, .81, 1], 1, (v, t) => mix(face(edge, v), point(edge, v, -.014), t), mul(X, q * s));
    }
    if (p.lod || h(.5) < .019) return;
    for (const v of [-.58, -.18, .23, .62])
      p.skin(lamps, mat, count, [0, .071], (u, t) => plus(face(u, v + t), Z, .0017 * f), mul(Z, f), undefined, .55);
  }
  grille(p: Press, f: number, part: string, a: number, b: number, y: number, h: number, ribs: number, depth = .033) {
    const out = mul(Z, f), rows = steps(p.count(12, 7, 5), a, b);
    const at = (u: number, v: number, proud = 0) => this.face(f, u, y + v * h, depth + proud);
    p.skin(part, fittings, rows, 2, at, out, wire(y + h / 2), .69);
    if (p.lod === 2) return;
    for (const q of sides) {
      const v = .5 + q * .5, edge = q < 0 ? a : b;
      p.skin(part, dark, rows, [0, 1], (u, t) => at(u, v, .016 * t), mul(Y, -q));
      p.skin(part, dark, 4, 1, (v, t) => at(edge, v, .016 * t), mul(X, -q * Math.sign(b - a)));
    }
    // Set the backing bars behind the folded louvres, so the gaps are deep even on plain paint.
    if (!p.lod) for (const u of steps(Math.max(2, Math.round(abs(b - a) * 8)), a, b).slice(1, -1))
      p.skin(part, dark, [u - .003, u + .003], 4, (t, v) => at(t, v, .004), out, undefined, .64);
    const lip = min(.007 / h, .32 / (ribs + 1));
    for (let i = 1; i <= ribs; i++) {
      const v = i / (ribs + 1);
      p.skin(part, dark, rows, p.lod ? [0, 1] : [0, 1, 2], (u, t) =>
        at(u, v + lip * (t - .5), t === 2 ? .005 : .015), out);
    }
  }
  rearWing(p: Press, at: V, span: number, chord: number, height: number, posts: number) {
    p.node('wing', at);
    const axis = [X, [0, .985, -.173] as V, [0, .173, .985] as V];
    const foil = [[-.5, 0], [-.431, -.016], [-.11, -.028], [.49, -.009], [.5, .002], [.435, .006], [-.184, .013], [-.433, .01], [-.5, 0]];
    p.skin('wing', dark, [-1, 1], foil.map((_, i) => i), (u, i) =>
      plus(plus(plus(at, X, u * span * .5), axis[1], foil[i][1]), axis[2], chord * foil[i][0]),
      (_, i) => i === 0 || i === 8 ? front : i === 4 ? Z : mul(axis[1], i < 4 ? -1 : 1));
    for (const s of sides) {
      p.box('wing', black, plus(at, [s * posts, -height / 2, -.035]), [.03, height, .114], .011);
      p.box('wing', black, plus(at, [s * span * .5, .004, 0]), [.015, .099, chord + .022], .006, undefined, axis);
      if (!p.lod) for (const z of [-.31, .29]) {
        const bolt = plus(plus(at, X, s * span / 2), axis[2], z * chord);
        p.tube('wing', chrome, bolt, plus(bolt, X, s * .011), .007, 6, true);
      }
    }
  }
  // The floor, guard and axle tubes of the standard running gear end inside the bodywork.
  running(p: Press) {
    const { spec, d } = this, gear = new Press(p.lod);
    running(gear, this.axle, spec.track / 2, spec.radius, spec.tyre, d.spokes, d.base - .207, d);
    for (const [key, n] of gear.nodes) {
      if (key === 'underbody' || key === 'guard') {
        for (const part of n.parts) {
          const a = part.position;
          for (let i = 0; i < a.length; i += 3) {
            a[i] = Math.sign(a[i]) * min(abs(a[i]), spec.track * .5, this.width(0) - .076);
            a[i + 2] = min(this.rear - .049, max(this.front + .049, a[i + 2]));
          }
        }
        p.node(key).parts.push(...n.parts);
      } else p.nodes.set(key, n);
      if (this.shape.hub && key.startsWith('wheel_')) {
        const r = this.shape.hub, at = n.translation, out = mul(X, Math.sign(at[0])), depth = spec.tyre * .7;
        p.lathe(key, chrome, at, out, [[depth - .031, r], [depth, r], [depth + .017, r * .77], [depth + .029, .0001]], p.count(22, 14, 9));
      }
    }
    // Close the inner ends of the wheel tubs. In a low side view the opposite
    // wing would otherwise show through the gap above the tread.
    const arch = steps(p.count(24, 15, 10), 0, PI);
    for (const f of sides) for (const s of sides)
      p.skin('underbody', 'underbody', arch, 1, (a, t) =>
        [s * .506, d.base + t * (spec.radius + this.rim * sin(a) - d.base), f * this.axle - this.rim * cos(a)],
        mul(X, s), undefined, .42);
    dressWheels(p, d, this.shape.hub ? spec.tyre * .7 + .029 : 0);
  }
  async cabin(p: Press, suffix: string) {
    await cockpit(p, suffix, this.spec.eye[1] - 1.075, this.shape.cabin);
    upholstery(p, sides.map(s => [s * .335, this.spec.eye[1], .13]), this.d);
  }
  async build() {
    const { spec, shape: d } = this, dir = 'assets/car/' + d.id + '/';
    const pair = ([x, y, z]: V): V[] => sides.map(s => [s * x, y, z]);
    const drive = d.pods.flatMap(pair);
    if (d.searchlight) drive.push(d.searchlight);
    mkdirSync(dir + 'tex', { recursive: true });
    for (const lod of [0, 1, 2]) {
      const p = new Press(lod), suffix = lod ? '_lod' + lod : '';
      for (const s of sides) {
        this.sides(p, s);
        this.mirror(p, s);
      }
      this.frame(p); this.ends(p);
      p.nodes.delete('wing');
      this.d.finish(p, this);
      for (const at of drive) this.pod(p, at);
      this.running(p);
      await this.cabin(p, suffix);
      p.write(dir + 'car' + suffix + '.glb');
    }
    this.shadow(dir);
    const json = { eye: spec.eye, lamps: { head: pair(d.head), drive }, exhaust: spec.pipes, brake: pair(d.brake) };
    await Bun.write(dir + 'car.json', JSON.stringify(json, null, 1));
    const { ink, light, sign } = makerOf(d.id)!;
    const panel = { id: d.id, cabin: d.cabin, plate: d.plate, legend: d.legend, maker: spec.maker.toUpperCase(), name: spec.name.toUpperCase(), limit: spec.limit, sport: true, badge: [sign, ink, light] };
    const pictures = Bun.spawnSync(['python3', 'art/range/paint.py', JSON.stringify(panel), ...process.argv.slice(2)], { stderr: 'inherit' });
    if (pictures.exitCode) throw new Error('paint');
    const file = dir + 'tex/materials.json', table = await Bun.file(file).json();
    const { works, road } = d.wheels;
    table.rim = { base: works.slice(0, 3), roughness: works[3], metallic: works[4], clearcoat: .3, road };
    if (d.lenses) table.lamp_drive.base = d.lenses;
    if (!drive.length) delete table.lamp_drive;
    await Bun.write(file, JSON.stringify(table, null, 1));
  }
}
