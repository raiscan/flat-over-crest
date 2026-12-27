/** Five-door estate and three-door hatch share the construction of the wings, screen and doors.
 * The outlines and the faces are drawn in each car's own file. All the points lie in game space. */
import { mkdirSync } from 'node:fs';
import { CAR_SPEC, type CarId } from '../../src/contracts.ts';
import { Press, type V, type UV, X, Y, Z, mul, plus, mix, steps } from './press.ts';
import { makerOf } from '../../src/shared/privateer/makers.ts';
import { lining, scuttle, surround, type Cabin } from './cabin.ts';
import { running, cockpit, type RunningGear } from './fittings.ts';

export const body = 'body', paint = 'paint', black = 'trim', chrome = 'metal_bright', dark = 'metal_dark', lamps = 'lamps';
export const sides = [-1, 1], tag = (s: number) => s < 0 ? 'L' : 'R';
const { PI, sin, cos, abs, min, max } = Math, blend = (x: number, y: number, t: number) => x + (y - x) * t;
const side = (s: number): UV => ([, y, z]) => [.5 - s * .189 * z, (s > 0 ? .305 : .617) - (y - .16) * .18];
const plan: UV = ([x, , z]) => [.5 + z * .189, .814 - x * .196];
const end = (f: number): UV => ([x, y]) => [(f < 0 ? .15 : .849) + x * f * .155, (f < 0 ? .461 : .149) - (y - .16) * .15];
const along = (p: Press) => steps(p.count(20, 12, 8), -1, 1);

export interface Drawing extends RunningGear {
  id: CarId; cabin?: Cabin;
  /** From the front corner to the screen, up the front pillar and down again at the back window. */
  nose: number; screen: number; brow: number; peak: number; tail: number;
  /** Height at the belt, outline of the gutter, glass width at the gutter, rake of the last pillar. */
  waist: (z: number) => number; roof: (z: number) => number; crown: number; pillar: [number, number];
  /** B pillar, second shut line if any, sill height, running gear. */
  jamb: number; back?: number; base: number; gap: number; spokes: number; level?: boolean;
  /** Crown of the bonnet, sweep of the corners, height of the bumper seam. */
  rise: number; arch?: number; inset: number; seams: [number, number]; cladding?: boolean;
  head: V; brake: V; pods: V[];
  /** A light set into the bumper does not travel with a removable bar. */
  fog?: (car: Shell) => V; podScale?: number; podShell?: string; covers?: boolean;
  plate: string; legend: string; spare?: V; step?: number; deck?: number; boxArch?: boolean; lip?: boolean;
  wing?: (p: Press, foot: V) => void;
  finish: (p: Press, shell: Shell) => void;
}

export class Shell {
  spec;
  axle: number;
  rear: number;
  front: number;
  rim: number;
  half: number;
  constructor(readonly d: Drawing) {
    this.spec = CAR_SPEC[d.id];
    this.axle = this.spec.wheelbase / 2; this.half = this.spec.size[0] / 2;
    this.front = d.nose + d.inset; this.rear = d.tail - d.inset;
    this.rim = this.spec.radius + d.gap;
  }
  // Both ends turn towards the side in the same curve as the lids and the window sills.
  bend(u: number) { return this.d.inset * (.37 * u ** 2 + .63 * u ** 6); }
  width(z: number) { return this.half - .046 - .022 * max(0, abs(z) - 1.46) ** 2 + .011 * sin(z + .55); }
  tuck(h: number) {
    return -.039 * Math.exp(-h * 32) + .012 * Math.exp(-((h - .082) ** 2) * 550) - .007 * Math.exp(-((h - .161) ** 2) * 660)
      - .125 * max(0, h - .241) ** 2 - .16 * max(0, h - .509);
  }
  flank(s: number, z: number, y: number): V { return [s * (this.width(z) + this.tuck(max(0, this.d.waist(z) - y))), y, z]; }
  rimWidth(z: number) { return this.flank(1, z, this.d.waist(z))[0]; }
  /** The front and rear faces run from the sill (v=0) to the edge of the bonnet or rear glass. */
  face(f: number, u: number, y: number, proud = 0): V {
    const z = f < 0 ? this.front : this.rear;
    return [u * this.flank(1, z, y)[0], y, z + f * (this.d.inset - this.bend(u) + proud)];
  }
  nose(u: number, y: number, proud = .005) { return this.face(-1, u, y, proud); }
  tail(u: number, y: number, proud = .005) { return this.face(1, u, y, proud); }
  lid(u: number, v: number): V {
    const { screen, waist, rise, nose } = this.d, z = blend(this.front, screen, v);
    // The peaks over the wheels run out to zero at the bonnet seams, nose and scuttle.
    const lift = this.d.arch ? this.d.arch * 6.75 * u ** 4 * (1 - u * u) * sin(PI * v) : 0;
    return [u * this.rimWidth(z), waist(z) + lift + (1 - u ** 4) * blend(rise, .041, v) + .018 * (1 - u * u) * sin(PI * v),
      blend(nose + this.bend(u), screen - .113 * (1 - u ** 2), v)];
  }
  sides(p: Press, s: number) {
    const { d, axle, rim, spec, half } = this, { waist, base, jamb, back } = d, out = mul(X, s), uv = side(s);
    const start = max(d.screen, -axle + rim + .039), frontDoor = 'door_F' + tag(s), rearDoor = 'door_R' + tag(s);
    const split = back ? axle - rim - .06 : jamb, level = d.level ?? d.narrow, slope = level ? 3.4 : 2.6;
    const n = p.count(24, 15, 10), line = p.lod === 2 ? [0, .12, .51, 1] : [0, .018, .048, .11, .144, .21, .31, .53, .76, .91, 1];
    const at = (z: number, v: number, y = base) => this.flank(s, z, blend(waist(z), y, v));
    const arc = (v: number) => d.boxArch ? Math.sign(v) * Math.abs(v) ** .62 : v;
    const sheet = (name: string, l: number, r: number, centre?: number) => {
      const rows: number[][] = [], add = (z: number, y = base) => rows.push([z, y]);
      if (centre === undefined) steps(p.count(8, 4, 3), l, r).forEach(z => add(z));
      else {
        steps(p.count(4, 2, 1), l, centre - rim).forEach(z => add(z));
        for (const a of steps(n, 0, PI)) add(centre - rim * arc(cos(a)), spec.radius + rim * arc(sin(a)));
        steps(p.count(4, 2, 1), centre + rim, r).forEach(z => add(z));
      }
      p.skin(name, paint, rows.map((_, i) => i), line, (i, v) => {
        const [z, bottom] = rows[i];
        if (!back || name !== rearDoor && centre !== axle) return at(z, v, bottom);
        // At the belt the rear door reaches over the wheel. Halfway down it has to clear the wheel arch.
        const t = name === rearDoor ? (z - jamb) / (split - jamb) : max(0, (axle + .085 - z) / (axle + .085 - split));
        const shifted = z + t * (back - split) * max(0, 1 - v * slope);
        // Keep the shoulder level where a rear door comes close to the wheel.
        // Otherwise the two rows at the foot of the arch fold back over each other.
        if (level && centre === axle) return this.flank(s, shifted, max(bottom, blend(waist(shifted), base, v)));
        return at(shifted, v, bottom);
      }, out, uv);
      if (centre === undefined) return;
      const angles = [-1, ...steps(n, 0, PI), PI + 1];
      const wheel = (a: number, r: number, amount: number): V => {
        const b = min(PI, max(0, a)), z = centre - r * arc(cos(b)), y = a === b ? spec.radius + r * arc(sin(a)) : base;
        const edge = this.flank(1, z, y)[0], high = half - (a === b ? .002 : .042);
        return [s * (amount < 0 ? .497 : blend(edge - .005, high, amount)), y, z];
      };
      const rings = p.lod === 2 ? [[0, 1], [.043, .95], [.093, 0]] : [[-.003, .71], [0, .965], [.012, 1], [.039, .94], [.068, .33], [.093, 0]];
      p.skin(body, d.cladding ? black : paint, angles, rings.map((_, i) => i), (a, j) => wheel(a, rim + rings[j][0], rings[j][1]), out, d.cladding ? undefined : uv);
      p.skin('underbody', 'underbody', angles, [0, 1], (a, j) => wheel(a, rim - .003, j ? .83 : -1),
        a => [s * .1, -sin(min(PI, max(0, a))), cos(min(PI, max(0, a)))], undefined, .5);
    };
    sheet(body, this.front, start, -axle);
    sheet(frontDoor, start, jamb);
    if (back) sheet(rearDoor, jamb, split);
    sheet(body, split, this.rear, axle);
    const seams = [start, jamb, ...back ? [back] : []];
    for (const [index, z] of seams.entries()) {
      const edge = (v: number) => index === 2 ? blend(z, split, min(1, v * slope)) : z - .024 * v;
      p.skin(body, black, [-.0035, .0035], line, (u, v) => plus(at(edge(v) + u, v), out, d.cladding ? .003 : .002), out);
      if (!index) continue;
      const name = index === 1 ? frontDoor : rearDoor, pt = at(edge(.157) - .146, .157);
      p.box(name, black, pt, [.031, .05, .185], p.lod ? 0 : .015);
      p.box(name, d.cladding ? black : chrome, plus(pt, out, .019), [.022, .025, .15], p.lod ? 0 : .01);
    }
    const sill = axle - rim + .022;
    p.skin(body, d.cladding ? black : paint, steps(p.count(8, 5, 3), -sill, sill), [0, .08, .68, .87, 1], (z, v) => {
      const y = base - .016 + v * (d.cladding ? .165 : .091);
      return [s * (this.flank(1, z, y)[0] + .053 * (1 - v ** 4)), y, z];
    }, out, d.cladding ? undefined : uv);
    const mirror = 'mirror_' + tag(s), h = waist(start), foot: V = [s * (d.narrow ? half - .073 : .765), h - .02, start + .187];
    p.node(mirror, foot); p.tube(mirror, black, foot, plus(foot, [s * .143, .082, -.022]), .028, 10);
    const glass = plus(foot, [s * .155, .084, -.025]);
    p.box(mirror, black, glass, [.203, .127, .132], .047);
    p.box(mirror, 'mirror', plus(glass, Z, .064), [.148, .079, .008], .003);
    if (!p.lod) {
      const cap = at(back ? this.rear - .244 : 1.393, .16);
      if (s < 0) p.skin(body, black, steps(24, 0, 2 * PI), [.061, .066], (a, r) =>
        plus(this.flank(s, cap[2] + r * cos(a), cap[1] + r * sin(a)), out, .005), out);
      const light = at(start - .133, .257);
      p.box(lamps, 'lamp_indicator', light, [.013, .029, .088], .005);
    }
  }
  frame(p: Press) {
    const { d } = this, rear = d.deck ?? this.rear, { waist, screen, brow, peak, crown, roof, jamb, back, pillar } = d;
    const a = (t: number) => blend(screen, brow, t) - .069 * sin(PI * t);
    const c = (t: number) => blend(rear, peak, t) + .045 * sin(PI * t);
    const w = (z: number, t: number) => blend(this.rimWidth(z), crown, t) + .027 * sin(PI * t);
    const y = (z: number, t: number) => blend(waist(z), roof(z), t);
    const m = p.count(9, 5, 3), n = p.count(15, 10, 6);
    for (const f of sides) {
      const pane = (u: number, t: number): V => {
        const z = f < 0 ? a(t) : c(t), bow = f < 0 ? .113 * (1 - u * u) : d.inset - this.bend(u);
        return [u * w(z, t), y(z, t) + (1 - u ** 4) * blend(.041, .032, t), z + f * blend(bow, .056 * (1 - u * u), t)];
      };
      const skin = (material: string, x1: number, x2: number, y1: number, y2: number, name = f > 0 && !d.deck ? 'bootlid' : body) =>
        surround(p, d.cabin, name, material, steps(abs(x2 - x1) > .5 ? n : 2, x1, x2), steps(y2 - y1 > .5 ? m : 1, y1, y2), pane, [0, .8, f], material === paint ? plan : undefined);
      if (f > 0 && d.step) {
        // Raised outer corners of the bottom seal. The centre stays low enough for the wiper.
        for (const s of sides) {
          const rise = d.step;
          skin('glass', 0, s * .586, .062, .925, 'glass');
          skin('glass', s * .586, s * .61, .062 + rise, .925, 'glass');
          skin('glass', s * .61, s * .92, .062 + rise, .925, 'glass');
          skin(paint, s * .61, s * .92, .023, .023 + rise);
          skin(black, s * .61, s * .92, .023 + rise, .062 + rise);
          skin(black, s * .586, s * .61, .062, .062 + rise);
        }
      } else skin('glass', -.92, .92, .062, .925, 'glass');
      const edge = f < 0 ? .967 : .947;
      for (const s of sides) {
        skin(paint, s * edge, s, 0, 1); skin(black, s * .92, s * edge, 0, 1);
      }
      const foot = f > 0 && d.step ? .61 : .92;
      skin(black, -foot, foot, .023, .062); skin(black, -.92, .92, .925, .98);
      skin(paint, -.92, .92, 0, .023); skin(paint, -.92, .92, .98, 1);
      if (f > 0 && !d.deck) {
        // The spindle stands in the lower black band. The blade follows the bow of the glass.
        const blade = (u: number, v: number) => plus(pane(u, v), Z, .012);
        p.tube('bootlid', black, blade(0, .038), blade(.365, .108), .01);
        p.tube('bootlid', black, blade(.184, .09), blade(.478, .113), .009);
        p.tube('bootlid', black, blade(.478, .113), blade(.76, .129), .009);
        p.skin(lamps, 'lamp_brake', 6, 1, (u, v) => blade((u - .5) * .572, .928 + v * .045), Z);
      }
      if (f < 0) for (const s of sides) {
        const name = 'wiper_' + tag(s), start = s > 0 ? .84 : .012;
        const blade = (du: number, t: number) => plus(pane(start - du, t), Y, .01);
        const pin = blade(0, .025); p.node(name, pin);
        p.tube(name, black, plus(pin, Y, -.022), pin, .016, 8, true);
        p.tube(name, dark, pin, blade(.39, .066), .006);
        p.tube(name, black, blade(.149, .059), blade(.68, .079), .008);
      }
    }
    const cap = (u: number, v: number): V => {
      const z = blend(brow, peak, v), span = 1 - u * u;
      return [u * (crown + .02 * sin(PI * v)), roof(z) + (1 - u ** 4) * (.032 + .038 * sin(PI * v)), z + .056 * (2 * v - 1) * span];
    };
    p.skin(body, paint, along(p), p.count(15, 9, 5), cap, Y, plan);
    lining(p, d.cabin, steps(6, -1, 1), (u, v) => plus(cap(u, v), Y, -.021));
    for (const s of sides) {
      const out = mul(X, s), at = (z: number, t: number): V => [s * w(z, t), y(z, t), z];
      type Edge = (t: number) => number;
      const front: Edge = t => a(t) + .069 + .035 * t ** 7;
      const post: Edge = t => jamb - .093 * t;
      const last: Edge = t => c(t) - blend(pillar[0], pillar[1], t) - .055 * t ** 5;
      const strip = (what: string, l: Edge, r: Edge, bottom = 0, top = 1, count = 2) =>
        surround(p, d.cabin, what === 'glass' ? 'glass' : body, what, count, steps(top - bottom > .3 ? m : 1, bottom, top), (u, t) => at(blend(l(t), r(t), u), t), out, what === paint ? side(s) : undefined);
      const pane = (l: Edge, r: Edge) => {
        const left = (t: number) => l(t) + .016 + .05 * (2 * t - 1) ** 8;
        const right = (t: number) => r(t) - .016 - .04 * (2 * t - 1) ** 8;
        strip(black, l, left, 0, .92); strip(black, right, r, 0, .92);
        strip(black, left, right, 0, .045, m); strip('glass', left, right, .045, .887, m);
        strip(black, left, right, .887, .92, m); strip(paint, l, r, .92, 1, m);
      };
      strip(paint, a, front); strip(paint, last, c, 0, 1, 5);
      const b0 = (t: number) => post(t) - .038, b1 = (t: number) => post(t) + .039;
      pane(front, b0); strip(black, b0, b1, 0, .92); strip(paint, b0, b1, .92);
      if (!back || d.deck) pane(b1, last);
      else {
        const c0 = (t: number) => back - .031 - t * .119, c1 = (t: number) => c0(t) + .066;
        pane(b1, c0); strip(black, c0, c1, 0, .92); strip(paint, c0, c1, .92); pane(c1, last);
      }
      const rail = steps(n, screen, rear);
      p.skin(body, black, rail, [.012, .029], (z, t) => plus(at(z, t), out, .002), out);
      if (!p.lod) p.skin(body, black, [.891, .904], steps(12), (u, v) => plus(cap(u * s, v), Y, .002), Y);
    }
    const width = .769, rows = steps(p.count(11, 6, 3));
    const lid = this.lid.bind(this);
    p.skin('bonnet', paint, steps(n, -width, width), rows, lid, Y, plan);
    scuttle(p, d.cabin, 10, (u, v) => mix(lid(u, 1), [u * .708, .841 + this.spec.eye[1] - 1.075, -.604], v));
    p.box(body, 'underbody', [0, waist(-1.45) - .198, (this.front + screen) / 2], [1.287, .23, screen - this.front], 0, undefined, undefined, .55);
    for (const s of sides) {
      p.skin(body, black, [s * width, s * (width + .009)], rows, lid, Y);
      p.skin(body, paint, steps(p.count(5, 3, 2), s * (width + .009), s), rows, lid, Y, plan);
      if (p.lod === 2) continue;
      const pin = lid(s * .61, .208);
      p.tube('pins', chrome, plus(pin, Y, -.012), plus(pin, Y, .005), .024, 10, true);
      p.tube('pins', dark, pin, plus(pin, Y, .016), .007, 6, true);
    }
    if (d.deck) {
      // A separate boot. Keep the glass and the rear pillars with the roof when the lid springs open.
      const stations = steps(p.count(10, 6, 3), rear, this.rear);
      const deck = (u: number, z: number): V =>
        [u * this.rimWidth(z), waist(z) + .041 * (1 - u ** 4), z + d.inset - this.bend(u)];
      p.skin('bootlid', paint, steps(n, -.642, .642), stations, deck, Y, plan);
      for (const s of sides) {
        p.skin(body, black, [s * .642, s * .652], stations, deck, Y);
        p.skin(body, paint, steps(p.count(5, 3, 2), s * .652, s), stations, deck, Y, plan);
      }
      p.box(body, 'underbody', [0, waist(rear) - .12, (rear + this.rear) / 2], [1.351, .183, this.rear - rear]);
      const sill = deck(0, this.rear - .074);
      p.node('wing', sill);
      if (d.wing) return d.wing(p, sill);
      p.box('wing', black, plus(sill, Y, .039), [1.435, .095, .136], .019, undefined, [X, [0, .91, .414], [0, -.414, .91]]);
      return;
    }
    if (d.lip) return; // The fastback's wing sits at the foot of the glass.
    const spoiler = cap(0, .973);
    p.node('wing', spoiler);
    if (d.wing) return d.wing(p, spoiler);
    p.box('wing', black, plus(spoiler, [0, .097, .126]), [1.324, .051, .241], .019, undefined, [X, [0, .977, -.213], [0, .213, .977]]);
    for (const s of sides) p.box('wing', black, plus(spoiler, [s * .493, .047, .068]), [.045, .143, .096], p.lod ? 0 : .017);
  }

  ends(p: Press) {
    const { d } = this;
    for (const f of sides) {
      const back = f > 0, z = back ? this.rear : this.front, seam = d.seams[back ? 1 : 0], bumper = back ? 'bumper_R' : 'bumper_F', out = mul(Z, f);
      const height = (u: number) => d.waist(z) + (1 - u ** 4) * (back ? .041 : d.rise);
      const panel = (u: number, v: number) => this.face(f, u, blend(seam, height(u), v));
      if (!back) p.skin(body, paint, along(p), [0, .25, .668, .89, 1], panel, out, end(f));
      else {
        p.skin('bootlid', paint, steps(p.count(15, 8, 6), -.642, .642), [0, .19, .3, .74, .928, 1], panel, out, end(f));
        for (const s of sides) {
          p.skin(body, black, [s * .642, s * .652], 3, panel, out);
          p.skin(body, paint, steps(p.count(6, 4, 3), .652 * s, s), 4, panel, out, end(f));
        }
        p.box(body, 'underbody', [0, seam + .036, z - .078], [1.35, .42, .134]);
      }
      p.node(bumper, [0, seam - .14, z]);
      const band = (u: number, v: number) => this.face(f, u, blend(d.base, seam, v), (.025 * sin(PI * v) - .027 * (1 - v) ** 5) * (1 - u ** 6));
      p.skin(bumper, d.cladding ? black : paint, along(p), [0, .03, .09, .19, .42, .7, .91, .98, 1], band, out, d.cladding ? undefined : end(f));
      p.skin(bumper, black, along(p), [.974, 1], (u, v) => plus(band(u, v), out, .002), out);
      p.skin(bumper, black, along(p), [-.067, .02, .09], (u, v) => plus(band(u, v), out, .014), out);
      const onGate = back && !d.spare;
      const y = onGate ? seam + .148 : back ? seam - .13 : seam - .081;
      const point = this.face(f, 0, y, onGate ? .009 : !back && d.cladding ? .095 : .034);
      const panelName = onGate ? 'bootlid' : bumper;
      p.box(panelName, black, point, [.48, .113, .03], p.lod ? 0 : .009);
      p.skin(panelName, 'plate', 1, 1, (u, v) => plus(point, [f * .464 * (u - .5), .097 * (.5 - v), .016 * f]), out,
        (_, u, v) => [(10 + 456 * u) / 1024, ((back ? 519 : 394) + 100 * v) / 1024]);
      if (onGate) {
        p.box('bootlid', black, this.tail(0, y + .091, .014), [.298, .038, .047], p.lod ? 0 : .01);
        p.skin('bootlid', 'plate', 1, 1, (u, v) => this.tail(.458 + (u - .5) * .251, seam + .055 + .029 * (.5 - v), .006), Z,
          (_, u, v) => [.478 * u, (785 + 64 * (v - .5)) / 1024]);
      }
    }
    const pipe = this.spec.pipes[0] as V | undefined, axis = mul(Z, -1);
    if (pipe) {
      p.lathe('underbody', chrome, pipe, axis, [[0, .039], [.007, .044], [.054, .044], [.056, .037], [.361, .037]], p.count(22, 12, 8));
      p.tube('underbody', black, pipe, plus(pipe, axis, .012), .034, 12, true);
      p.box('underbody', dark, plus(pipe, axis, .345), [.181, .12, .211], p.lod ? 0 : .031);
    }
    if (!p.lod) {
      const at = this.tail(pipe && pipe[0] > 0 ? -.469 : .469, d.base, -.014);
      p.tube('underbody', dark, plus(at, Z, -.085), at, .015);
      const loop = steps(12, 0, 2 * PI).map(a => plus(at, [.032 * cos(a), -.031 + .032 * sin(a), .008]));
      for (let j = 1; j < loop.length; j++) p.tube('underbody', 'caliper', loop[j - 1], loop[j], .008, 5);
    }
  }
  // The leading edge of each lens follows the wrap round the end of the car.
  lens(p: Press, f: number, s: number, start: number, stop: number, line: (u: number) => number,
       h: (u: number) => number, mat: string, depth: number, count = p.count(12, 7, 5)) {
    const at = (u: number, v: number) => this.face(f, s * blend(start, stop, u), line(u) + h(u) * v, depth + .01 * (1 - v * v));
    p.skin(lamps, mat, count, [-1, -.827, 0, .826, 1], at, mul(Z, f));
    if (mat !== black) return;
    for (const q of sides) p.skin(lamps, black, count, [0, 1], (u, v) => plus(at(u, q), Z, -f * v * (depth + .023)), mul(Y, q));
  }
  pod(p: Press, at: V) {
    const name = 'lamp_pod', axis = mul(Z, -1), n = p.count(20, 12, 8);
    const k = this.d.podScale ?? 1;
    const turn = (finish: string, profile: number[][]) => p.lathe(name, finish, at, axis, profile.map(([z, r]) => [z * k, r * k]), n);
    turn(this.d.podShell ?? black, [[-.136, .039], [-.066, .089], [0, .094]]);
    turn(chrome, [[-.009, .094], [.005, .094], [.008, .085], [.006, .081]]);
    if (this.d.covers) {
      turn('lamp_drive', [[.005, .086], [.018, .082], [.021, .0001]]);
      for (const y of [-.026, .026]) p.box(name, dark, plus(at, [0, y * k, -.022 * k]), [.148 * k, .005, .006]);
    } else {
      turn('lamp_drive', [[0, .083], [-.019, .0001]]);
      turn('lamp_glass', [[.006, .085], [.014, .049], [.015, .0001]]);
      if (!p.lod) p.tube(name, chrome, plus(at, Z, .023 * k), plus(at, Z, -.004 * k), .012 * k, 10, true);
    }
    p.tube(name, black, plus(at, [0, -.111 * k, .079 * k]), plus(at, [0, -.043 * k, .026 * k]), .02 * k, 7);
  }
  shadow(dir: string) {
    const p = new Press(2), { d, spec, axle, half } = this, r = spec.radius;
    const z = [d.nose, -axle - r, -axle - r * .64, -axle - .111, -axle, -axle + .111, -axle + r, d.brow, 0, d.peak,
      axle - r, axle - .111, axle, axle + .111, axle + r * .72, axle + r, d.tail].sort((a, b) => a - b);
    if (d.spare) z.push(d.spare[2] + .05);
    const last = d.deck ?? d.tail;
    if (d.deck) { z.push(last); z.sort((a, b) => a - b); }
    const pair = (x: number, z: number, layer: number): V => {
      if (d.spare && z > d.tail) return [d.spare[0] + x * .291, d.spare[1] + .291 * (layer - 1), z];
      const diff = abs(abs(z) - axle), y = min(d.base, r - Math.sqrt(max(0, r * r - diff * diff)));
      const width = half - .061 * min(1, max(0, (diff - r) * 8));
      const up = min(1, max(0, min((z - d.screen + .113) / (d.brow - d.screen + .113), (last - z) / (last - d.peak))));
      if (layer === 0) return [x * width, abs(x) < .77 ? d.base - .041 : y, z];
      if (layer === 1) return [x * width, .54, z];
      return [x * blend(this.rimWidth(z), d.crown, up), blend(d.waist(z), d.roof(z), up) + .045 * (1 - x * x), z];
    };
    const span = [-1, -.797, -.69, 0, .69, .797, 1], rows = [0, 1, 2];
    for (const s of sides) {
      p.skin(body, paint, z, rows, (z, a) => pair(s, z, a), mul(X, s));
      p.skin(body, paint, span, z, (x, z) => pair(x, z, 1 + s), mul(Y, s));
      p.skin(body, paint, span, rows, (x, a) => pair(x, s < 0 ? d.nose : d.tail, a), mul(Z, s));
    }
    p.write(dir + 'car_proxy.glb');
  }
}

export async function make(d: Drawing) {
  const dir = 'assets/car/' + d.id + '/', shell = new Shell(d), { spec } = shell;
  const paired = ([x, y, z]: V): V[] => sides.map(s => [s * x, y, z]);
  mkdirSync(dir + 'tex', { recursive: true });
  for (const lod of [0, 1, 2]) {
    const p = new Press(lod), suffix = lod ? '_lod' + lod : '';
    for (const s of sides) shell.sides(p, s);
    shell.frame(p); shell.ends(p); d.finish(p, shell);
    for (const at of d.pods.flatMap(paired)) shell.pod(p, at);
    running(p, shell.axle, spec.track / 2, spec.radius, spec.tyre, d.spokes, d.base - .207, d);
    await cockpit(p, suffix, spec.eye[1] - 1.075, d.cabin);
    p.write(dir + 'car' + suffix + '.glb');
  }
  shell.shadow(dir);
  const json = { eye: spec.eye, lamps: { head: paired(d.head), drive: d.fog ? paired(d.fog(shell)) : d.pods.flatMap(paired) }, exhaust: spec.pipes, brake: paired(d.brake) };
  await Bun.write(dir + 'car.json', JSON.stringify(json, null, 1));
  const badge = makerOf(d.id);
  const panel = { id: d.id, cabin: d.cabin, electric: spec.electric, badge: badge && [badge.sign, badge.ink, badge.light], plate: d.plate, legend: d.legend, maker: spec.maker.toUpperCase(), name: spec.name.toUpperCase(), limit: spec.limit };
  const pictures = Bun.spawnSync(['python3', 'art/range/paint.py', JSON.stringify(panel), ...process.argv.slice(2)], { stderr: 'inherit' });
  if (pictures.exitCode) throw new Error('paint');
}
