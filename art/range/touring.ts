/** Five-door estate and three-door hatch share the construction of the wings, screen and doors.
 * The outlines and the faces are drawn in each car's own file. All the points lie in game space. */
import { mkdirSync } from 'node:fs';
import { CAR_SPEC, type CarId, type CarSpec } from '../../src/contracts.ts';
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

// Two enamel strips below the maker's sign, clear of the rolling counters.
export const badgeUV = (row = 0): UV => (_, u, v) => [(520 + 240 * u) / 1024, (762 + 62 * row + 46 * v) / 1024];

/** The silver bowl turns back behind the bright centre. Only the bulb and its inner cup light up. */
export function reflector(p: Press, name: string, at: V, axis: V, r: number, light: string, glass = name) {
  const n = p.count(24, 14, 8);
  const turn = (finish: string, rows: number[][]) => p.lathe(finish === 'lamp_glass' ? glass : name, finish, at, axis,
    rows.map(([z, w]) => [z * r, w * r]), n);
  if (p.lod === 2) {
    turn(light, [[0, 1], [-.13, .002]]);
    if (glass !== name) turn('lamp_glass', [[.02, 1], [.13, .001]]);
    return;
  }
  if (light === 'lamp_brake' || light === 'lamp_tail') {
    // Concentric steps moulded into a red lens.
    turn(light, [[0, 1], [.061, .84], [.032, .75], [.104, .67], [.067, .55], [.131, .44], [.156, .001]]);
  } else {
    turn('lamp_reflector', [[.01, 1], [-.132, .86], [-.232, .65], [-.287, .43]]);
    turn(light, [[-.281, .467], [-.197, .342], [-.128, .001]]);
    if (!p.lod) {
      turn(dark, [[-.021, .967], [.015, .931]]);
      turn(chrome, [[-.185, .119], [.013, .126], [.042, .086], [.048, .001]]);
      // A narrow shield throws a different reflection from the two halves of the bowl.
      const across: V = [-axis[2], 0, axis[0]], centre = plus(at, axis, -.042 * r);
      p.skin(name, dark, [-.893, .893], [-.038, .029], (u, v) => plus(plus(centre, across, u * r), Y, r * v), axis);
    }
  }
  turn('lamp_glass', [[.025, 1], [.12, .78], [.176, .44], [.192, .001]]);
}

/** The stamped or cast centre lives on the rotating wheel. Keep the tyre and the brake disc untouched. */
export function wheelTrim(p: Press, spec: CarSpec, gear: RunningGear & { spokes: number }) {
  if (p.lod === 2) return;
  const size = spec.radius / .3, width = spec.tyre / .1, n = p.count(40, 22, 12);
  for (const [name, node] of p.nodes) {
    if (!name.startsWith('wheel_')) continue;
    const centre = node.translation, s = Math.sign(centre[0]), out = mul(X, s);
    const turn = (material: string, rows: number[][], count = n) =>
      p.lathe(name, material, centre, out, rows.map(([x, r]) => [width * x, size * r]), count);
    turn(gear.pressed ? dark : chrome, [[.093, .177], [.097, .177], [.098, .173], [.094, .171]]);
    if (p.lod) continue;
    // The old pressed webs and the light vanes each have their own rolled edge.
    if (gear.pressed) turn('rim', [[.064, .081], [.069, .077], [.069, .07], [.063, .066]]);
    else for (let i = 0; i < gear.spokes; i++) {
      const a = i * 2 * PI / gear.spokes, b = a + (gear.sweep ?? 0), dish = gear.dish ?? 0;
      const vane: V = [0, cos(b), sin(b)], tangent: V = [0, -sin(b), cos(b)];
      const root = plus(centre, [0, cos(a), sin(a)], size * .106);
      const w = gear.vane ?? (gear.spokes === 6 ? .054 : .038);
      p.skin(name, gear.wheelFace ? 'rim' : gear.wheelLip ?? 'rim', [-1, -.68, .38, 1], [0, .35, .84, 1], (u, t) => {
        const x = .053 + dish * t + .007 * (1 - u * u) - .006 * (2 * t - 1) ** 6;
        const pt = plus(plus(root, out, width * x), vane, size * .105 * (t - .5));
        return plus(pt, tangent, size * w * u * (.42 - .21 * t));
      }, out);
    }
    if (!gear.cap) {
      turn(dark, [[.054, .054], [.064, .053], [.065, .025], [.07, .023]], 22);
      const lugs = gear.pressed || gear.spokes % 4 === 0 ? 4 : 5;
      for (let i = 0; i < lugs; i++) {
        const a = i * 2 * PI / lugs, at = plus(centre, [0, cos(a), sin(a)], size * .041);
        p.lathe(name, chrome, at, out, [[.063 * width, .009], [.072 * width, .009], [.074 * width, .006], [.074 * width, .0001]], 6);
      }
      turn(chrome, [[.067, .026], [.072, .026], [.073, .021]], 16);
    }
    const r = size * (gear.cap ? .028 : .022);
    p.lathe(name, 'plate', centre, out, [[(gear.cap ? .084 : .073) * width, r], [(gear.cap ? .085 : .074) * width, .0001]], 16,
      ([, y, z]) => [(640 - s * 99 * (z - centre[2]) / r) / 1024, (640 - 99 * (y - centre[1]) / r) / 1024]);
  }
}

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
  /** Height and station of the side indicator, for a car that has something else in its usual place. */
  repeater?: [number, number];
  head: V; brake: V; pods: V[];
  /** A light set into the bumper does not travel with a removable bar. */
  fog?: (car: Shell) => V; podScale?: number; podShell?: string; covers?: boolean;
  mirrorInk?: 1 | 2; plate: string; legend: string; spare?: V; step?: number; deck?: number; boxArch?: boolean; lip?: boolean;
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
  constructor(readonly d: Drawing, readonly touring = false) {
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
  flank(s: number, z: number, y: number): V {
    const top = this.d.waist(z), h = max(0, top - y);
    let x = this.width(z) + this.tuck(h);
    if (this.touring && h > 0) {
      // Press a hollow above the sill. Let the crease run out before either wheel arch.
      const end = min(1, max(0, (this.axle - this.rim + .025 - abs(z)) * 5));
      const v = h / (top - this.d.base), depth = this.spec.electric ? .023 : this.d.cladding ? .011 : .016;
      x += end * depth * (max(0, 1 - abs(v - .738) * 13) - .71 * max(0, 1 - abs(v - .606) * 5));
    }
    return [s * x, y, z];
  }
  rimWidth(z: number) { return this.flank(1, z, this.d.waist(z))[0]; }
  /** The front and rear faces run from the sill (v=0) to the edge of the bonnet or rear glass. */
  face(f: number, u: number, y: number, proud = 0): V {
    const z = f < 0 ? this.front : this.rear;
    return [u * this.flank(1, z, y)[0], y, z + f * (this.d.inset - this.bend(u) + proud)];
  }
  nose(u: number, y: number, proud = .005) { return this.face(-1, u, y, proud); }
  tail(u: number, y: number, proud = .005) { return this.face(1, u, y, proud); }
  // Radius of the turned edge at the front of the bonnet, dying away into the outer corners.
  roll(u: number) { return this.touring ? this.d.inset * .136 * (1 - u ** 4) : 0; }
  lid(u: number, v: number): V {
    const { screen, waist, rise, nose } = this.d, z = blend(this.front, screen, v);
    // The peaks over the wheels run out to zero at the bonnet seams, nose and scuttle.
    const lift = this.d.arch ? this.d.arch * 6.75 * u ** 4 * (1 - u * u) * sin(PI * v) : 0;
    return [u * this.rimWidth(z), waist(z) + lift + (1 - u ** 4) * blend(rise, .041, v) + .018 * (1 - u * u) * sin(PI * v),
      blend(nose + this.bend(u), screen - .113 * (1 - u ** 2), v) + this.roll(u) * (1 - v) ** 18];
  }
  /** How far the strip under a lid's edge falls over its 2 cm. It passes below the black line, where a car draws one there. */
  fall() { return .003; }
  /** How far down a side its points lie, from the belt (0) to the sill (1). The two ends use the same heights, so the corners close. */
  drops(p: Press) {
    const line = p.lod === 2 ? [0, .12, .51, 1] : [0, .018, .048, .11, .144, .21, .31, .53, .76, .91, 1];
    if (this.touring && !p.lod) line.splice(-3, 1, .606, .675, .723, .741, .788, .84);
    return line;
  }
  sides(p: Press, s: number) {
    const { d, axle, rim, spec, half } = this, { waist, base, jamb, back } = d, out = mul(X, s), uv = side(s);
    const start = max(d.screen, -axle + rim + .039), frontDoor = 'door_F' + tag(s), rearDoor = 'door_R' + tag(s);
    const split = back ? axle - rim - .06 : jamb, level = d.level ?? d.narrow, slope = level ? 3.4 : 2.6;
    const n = p.count(24, 15, 10), line = this.drops(p);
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
      if (this.touring && !p.lod) {
        // Rolled return into the dark wheel well. The plastic extensions on the rough-road cars bolt on.
        p.skin(body, dark, angles, [.001, .006], (a, r) => plus(wheel(a, rim + r, .994), out, .002), out, undefined, .67);
        if (d.cladding) for (const a of steps(6, .13, PI - .13)) {
          const point = wheel(a, rim + .024, 1);
          p.lathe(body, dark, point, out, [[-.004, .007], [.003, .007], [.004, .002]], 6);
        }
      }
      p.skin('underbody', 'underbody', angles, [0, 1], (a, j) => wheel(a, rim - .003, j ? .83 : -1),
        a => [s * .1, -sin(min(PI, max(0, a))), cos(min(PI, max(0, a)))], undefined, .5);
      // Close the wheel well against the floor so the opposite wing cannot show above the tyre.
      if (this.touring && p.lod < 2) p.skin('underbody', 'underbody', steps(n, 0, PI), [0, 1], (a, t) => {
        const [x, y, z] = wheel(a, rim - .003, -1);
        return [x, blend(base, y, t), z];
      }, out, undefined, .35);
    };
    sheet(body, this.front, start, -axle);
    sheet(frontDoor, start, jamb);
    if (back) sheet(rearDoor, jamb, split);
    sheet(body, split, this.rear, axle);
    const seams = [start, jamb, ...back ? [back] : []];
    for (const [index, z] of seams.entries()) {
      const edge = (v: number) => index === 2 ? blend(z, split, min(1, v * slope)) : z - .024 * v;
      // The distant drawing also measures room for stickers. Keep a flat shut line there,
      // otherwise the raised returns split the usable paint on the Foldaway's quarter.
      if (this.touring && p.lod < 2) {
        p.skin(body, black, [-.005, -.002, .002, .005], line, (u, v) => plus(at(edge(v) + u, v), out, .006 - abs(u) * .62), out);
      } else p.skin(body, black, [-.0035, .0035], line, (u, v) => plus(at(edge(v) + u, v), out, d.cladding ? .003 : .002), out);
      if (!index) continue;
      const name = index === 1 ? frontDoor : rearDoor, pt = at(edge(.157) - .146, .157);
      if (this.touring && !p.lod) {
        const lock = plus(pt, [s * .021, -.001, .068]);
        p.lathe(name, chrome, lock, out, [[0, .011], [.012, .011], [.014, .008], [.014, .001]], 10);
        p.box(name, black, plus(lock, out, .015), [.002, .011, .002]);
      }
      p.box(name, black, pt, [.031, .05, .185], p.lod ? 0 : .015);
      p.box(name, d.cladding ? black : chrome, plus(pt, out, .019), [.022, .025, .15], p.lod ? 0 : .01);
    }
    // Both ends of the sill run in under the foot of the wheel arch flares.
    const sill = axle - rim - .006, reach = sill - .07;
    p.skin(body, d.cladding ? black : paint, [-sill, ...steps(p.count(8, 5, 3), -reach, reach), sill], [0, .08, .68, .87, 1], (z, v) => {
      const end = abs(z) === sill, y = base - (end ? 0 : .016) + v * (d.cladding ? .165 : .091);
      return [s * (this.flank(1, z, y)[0] + (end ? .02 : .053) * (1 - v ** 4)), y, z];
    }, out, d.cladding ? undefined : uv);
    const mirror = 'mirror_' + tag(s), h = waist(start), foot: V = [s * (d.narrow ? half - .073 : .765), h - .02, start + .187];
    const stalk = this.touring ? max(0, half - .883) : 0;
    p.node(mirror, foot); p.tube(mirror, black, foot, plus(foot, [s * (.143 + stalk), .082, -.022]), .028, 10);
    const glass = plus(foot, [s * (.155 + stalk), .084, -.025]);
    p.box(mirror, black, glass, [.203, .127, .132], .047);
    p.box(mirror, 'mirror', plus(glass, Z, .064), [.148, .079, .008], .003);
    if (this.touring && p.lod < 2) {
      // A cast plinth at the foot of the quarter light and a separate painted cap.
      if (d.mirrorInk) {
        const curve = [-1, -.94, -.81, -.67, -.5, .5, .67, .81, .94, 1];
        p.skin(mirror, paint, curve, [-.22, 0, .35, .84, 1.26, 1.54], (u, v) => {
          const a = (abs(u) - .5) * PI, r = .051 * cos(v);
          return plus(glass, [Math.sign(u) * (.0545 + r * sin(a)), .0165 + .051 * sin(v), -.019 - r * cos(a)]);
        }, [0, .55, -1], (_, u, v) => [.5 + .055 * s + .02 * u, .32 + .009 * v]);
      }
      p.box(mirror, black, plus(foot, [s * (.033 + stalk), .024, 0]), [.076, .094, .115], p.lod ? 0 : .018);
      if (!p.lod) p.skin(mirror, spec.electric ? 'lamp_indicator' : dark, steps(7, -.22, 1.55), [-.012, .001], (a, v) =>
        plus(glass, [s * (.0545 + .049 * cos(a)), v, -.019 - .049 * sin(a)]), [s, 0, -1]);
    }
    if (!p.lod) {
      if (s < 0) {
        const cap = this.touring ? at(this.rear - .133, .148) : at(back ? this.rear - .244 : 1.393, .16);
        // Set the filler behind the quarter lettering. The charging flap is square with rounded corners.
        const edge = (x: number) => this.touring && spec.electric ? Math.sign(x) * abs(x) ** .48 : x;
        p.skin(body, black, steps(24, 0, 2 * PI), [.061, .066], (a, r) =>
          plus(this.flank(s, cap[2] + r * edge(cos(a)), cap[1] + r * edge(sin(a))), out, .005), out);
      }
      // The indicator goes on bare wing between the door and the flare of the wheel arch, closer to the
      // door or higher up where that is narrow. It stands on the highest point of the metal under it.
      const power = d.boxArch ? 2 / .62 : 2;
      const bare = ([, y, z]: V) => (max(0, z - .054 + axle) ** power + max(0, y - .023 - spec.radius) ** power) ** (1 / power) > rim + .093;
      const places = [.257, .23, .2, .17, .14, .11].flatMap(v => [.133, .1, .072].map(ahead => at(start - ahead, v)));
      const [y, z] = d.repeater ?? (places.find(bare) ?? places[places.length - 1]).slice(1);
      const high = max(...[-.05, -.025, 0, .025, .05].flatMap(a => [-.019, 0, .019].map(b => this.flank(1, z + a, y + b)[0])));
      const light: V = [s * high, y, z];
      if (this.touring) p.box(lamps, black, light, [.022, .038, .1], .005);
      p.box(lamps, 'lamp_indicator', light, [.024, .029, .088], .005);
    }
  }
  frame(p: Press) {
    const { d } = this, rear = d.deck ?? this.rear, { waist, screen, brow, peak, crown, roof, jamb, back, pillar } = d;
    const a = (t: number) => blend(screen, brow, t) - .069 * sin(PI * t);
    const c = (t: number) => blend(rear, peak, t) + .045 * sin(PI * t);
    const w = (z: number, t: number) => blend(this.rimWidth(z), crown, t) + .027 * sin(PI * t);
    // A fastback's roof line has dropped below the belt by the time it reaches the boot. The pillar keeps climbing there.
    // The change from one to the other is a curve: at a sharp corner the long rows of the pillar would fold over each other.
    const climb = (rise: number) => rise > .14 ? rise : .06 + max(0, rise + .02) ** 2 / .32;
    const y = (z: number, t: number) => waist(z) + t * climb(roof(z) - waist(z));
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
    // Halfway along, the roof overhangs the tops of the windows. The lining under it stays inside them.
    lining(p, d.cabin, steps(6, -1, 1), (u, v) => plus(cap(u, v), [-.02 * u * sin(PI * v), -.021, 0]));
    for (const s of sides) {
      const out = mul(X, s), at = (z: number, t: number): V => [s * w(z, t), y(z, t), z];
      type Edge = (t: number) => number;
      const front: Edge = t => a(t) + .069 + .035 * t ** 7;
      const post: Edge = t => jamb - .093 * t;
      const last: Edge = t => c(t) - blend(pillar[0], pillar[1], t) - .055 * t ** 5;
      // Where a fastback's shoulder runs nearly level, a picture thrown from the side would smear. Let it climb as on a steeper pillar.
      const livery = side(s), steep: UV = ([x, y, z], u, t) => livery([x, max(y, waist(z) + .25 * t), z], u, t);
      const strip = (what: string, l: Edge, r: Edge, bottom = 0, top = 1, count = 2) =>
        surround(p, d.cabin, what === 'glass' ? 'glass' : body, what, count, steps(top - bottom > .3 ? m : 1, bottom, top), (u, t) => at(blend(l(t), r(t), u), t), out, what === paint ? steep : undefined);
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
      // Behind the last pillar the gutter line comes down to the belt. The strips keep their height there.
      const belt = (z: number, t: number): V => [s * w(z, t), waist(z) + t * max(.3, roof(z) - waist(z)), z];
      const rail = steps(n, screen, rear);
      p.skin(body, black, rail, [.012, .029], (z, t) => plus(belt(z, t), out, .002), out);
      if (this.touring && p.lod < 2) {
        const sill = d.cladding || this.spec.electric ? dark : chrome;
        p.skin(body, sill, rail, [0, .007, .014, .018], (z, t) => plus(belt(z, t), out, .004 + .006 * sin(PI * t / .018)), out);
        // The rubber channel at the top casts a fine shadow over the glass.
        const top = steps(n, front(.9), last(.9));
        p.skin(body, black, top, [.89, .904, .92], (z, t) => plus(at(z, t), out, t === .904 ? .012 : .004), out, undefined, .7);
      }
      if (!p.lod) p.skin(body, black, [.891, .904], steps(12), (u, v) => plus(cap(u * s, v), Y, .002), Y);
    }
    const width = .769, rows = steps(p.count(11, 6, 3));
    const lid = (u: number, v: number) => {
      if (v >= 0) return this.lid(u, v);
      const r = this.roll(u), a = v * PI / 2;
      return plus(this.lid(u, 0), [0, r * (cos(a) - 1), r * sin(a)]);
    };
    if (this.touring) {
      rows.unshift(...(p.lod ? [-1] : [-1, -.75, -.49, -.22]));
      if (p.lod < 2) p.skin(body, black, steps(n, -width, width), [0, .006], (u, h) => plus(lid(u, -1), [0, -h, -.002]), mul(Z, -1));
    }
    p.skin('bonnet', paint, steps(n, -width, width), rows, lid, Y, plan);
    scuttle(p, d.cabin, 10, (u, v) => mix(lid(u, 1), [u * .708, .841 + this.spec.eye[1] - 1.075, -.604], v));
    // The well under the bonnet stays below it, also where the bonnet falls away at the front corners.
    const least = Math.min(...[0, .15, .3].map(v => this.lid(.6435 / this.rimWidth(blend(this.front, screen, v)), v)[1]));
    const over = max(0, waist(-1.45) - .083 - least + .025);
    p.box(body, 'underbody', [0, waist(-1.45) - .198 - over / 2, (this.front + screen) / 2], [1.287, .23 - over, screen - this.front], 0, undefined, undefined, .55);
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
        [u * this.rimWidth(z), waist(z) + .041 * (1 - u ** 4) - (z < rear ? .006 : 0), z + d.inset - this.bend(u)];
      // The edge under the glass has its own points. A tongue below it closes the cracks between the two.
      stations.unshift(rear - .02);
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
    if (this.touring && p.lod < 2) {
      // Cambered blade with a turned-up trailing edge, formed end plates and a pair of low feet.
      const span = steps(p.count(12, 7, 4), -1, 1), chord = [0, .054, .222, .486, .818, .958, 1];
      const blade = (u: number, t: number, h: number) => {
        const thick = .005 + .017 * sin(PI * t ** .61);
        return plus(spoiler, [.662 * u, .083 + .046 * t - .012 * sin(PI * t) - .014 * u ** 2 + h * thick, .006 + .236 * t - .031 * u ** 2]);
      };
      for (const s of sides) {
        p.skin('wing', black, span, chord, (u, t) => blade(u, t, s), mul(Y, s));
        p.skin('wing', dark, span, [-1, 1], (u, h) => blade(u, s < 0 ? 0 : 1, h), mul(Z, s));
        const end = (t: number, v: number, x: number) => {
          const reach = .01 + .053 * (1 - (t - .77) ** 2);
          return plus(blade(s, t, 0), [s * x, v * reach, .018 * v]);
        };
        for (const f of sides) {
          p.skin('wing', dark, chord, [-1, 1], (t, v) => end(t, v, .008 * f), mul(X, s * f));
          p.skin('wing', black, chord, [-.008, .008], (t, x) => end(t, f, x), mul(Y, f));
          p.skin('wing', black, [-.008, .008], [-1, 1], (x, v) => end(f < 0 ? 0 : 1, v, x), mul(Z, f));
        }
        if (!p.lod) for (const t of [.24, .767])
          p.lathe('wing', chrome, end(t, 0, .008), mul(X, s), [[0, .007], [.003, .006], [.004, .001]], 6);
      }
      p.skin('wing', dark, span, [0, .012], (u, h) => plus(blade(u, 1, 1), Y, h), Z);
    } else p.box('wing', black, plus(spoiler, [0, .097, .126]), [1.324, .051, .241], .019, undefined, [X, [0, .977, -.213], [0, .213, .977]]);
    for (const s of sides) p.box('wing', black, plus(spoiler, [s * .493, .047, .068]), [.045, .143, .096], p.lod ? 0 : .017);
  }

  ends(p: Press) {
    const { d } = this;
    for (const f of sides) {
      const back = f > 0, z = back ? this.rear : this.front, seam = d.seams[back ? 1 : 0], bumper = back ? 'bumper_R' : 'bumper_F', out = mul(Z, f);
      const height = (u: number) => d.waist(z) + (1 - u ** 4) * (back ? .041 : d.rise);
      const panel = (u: number, v: number) => this.face(f, u, blend(seam, height(u) - (back ? 0 : this.roll(u)), v));
      const belt = d.waist(z), rows = [0, ...this.drops(p).map(v => (blend(belt, d.base, v) - seam) / (belt - seam)).filter(v => v > .01).reverse()];
      const gate = steps(p.count(15, 8, 6), -.642, .642), wing = steps(p.count(6, 4, 3), .652, 1);
      if (!back) p.skin(body, paint, along(p), rows, panel, out, end(f));
      else {
        p.skin('bootlid', paint, gate, rows, panel, out, end(f));
        for (const s of sides) {
          p.skin(body, black, [s * .642, s * .652], rows, panel, out);
          p.skin(body, paint, wing.map(u => s * u), rows, panel, out, end(f));
        }
        p.box(body, 'underbody', [0, seam + .036, z - .078], [1.35, .42, .134]);
      }
      p.node(bumper, [0, seam - .14, z]);
      const band = (u: number, v: number) => this.face(f, u, blend(d.base, seam, v), (.025 * sin(PI * v) - .027 * (1 - v) ** 5) * (1 - u ** 6));
      const shell = d.cladding ? black : paint, heights = [0, .03, .09, .19, .42, .7, .91, .98, 1];
      p.skin(bumper, shell, along(p), heights, band, out, d.cladding ? undefined : end(f));
      // Two panels that meet each have their own points along the edge, and slivers stay open between them.
      // A narrow tongue just behind the neighbour closes them: over the top, round both corners and up from the bumper.
      const tongue = (name: string, material: string, edge: number[], from: (t: number) => V, under: V, way: V, uv?: UV) =>
        p.skin(name, material, edge, [0, 1], (t, q) => plus(from(t), under, q), way, uv);
      tongue(body, paint, back ? [...wing.map(u => -u).reverse(), ...gate, ...wing] : along(p), u => panel(u, 1), [0, -this.fall(), -.02 * f], Y, plan);
      tongue(bumper, shell, along(p), u => band(u, 1), [0, .015, -.004 * f], out, d.cladding ? undefined : end(f));
      for (const s of sides) {
        tongue(body, paint, rows, v => panel(s, v), [-.005 * s, 0, -.02 * f], mul(X, s), side(s));
        tongue(bumper, shell, heights, v => band(s, v), [-.005 * s, 0, -.02 * f], mul(X, s), d.cladding ? undefined : side(s));
      }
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
        if (this.touring) {
          const line = seam + .047;
          p.skin('bootlid', 'plate', 5, 1, (u, v) => this.tail(.436 + (u - .5) * .241, line + .038 * (.5 - v), .01), Z, badgeUV());
          if (p.lod < 2) {
            const at = this.tail(-.408, line, .008);
            p.box('bootlid', chrome, at, [.058, .058, .016], .007);
            p.skin('bootlid', 'plate', 1, 1, (u, v) => plus(at, [.05 * (u - .5), .05 * (.5 - v), .009]), Z,
              (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
          }
        } else p.skin('bootlid', 'plate', 1, 1, (u, v) => this.tail(.458 + (u - .5) * .251, seam + .055 + .029 * (.5 - v), .006), Z,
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
      p.run('underbody', 'caliper', .008, loop, 6);
    }
  }
  // The leading edge of each lens follows the wrap round the end of the car.
  lens(p: Press, f: number, s: number, start: number, stop: number, line: (u: number) => number,
       h: (u: number) => number, mat: string, depth: number, count = p.count(12, 7, 5)) {
    const at = (u: number, v: number) => this.face(f, s * blend(start, stop, u), line(u) + h(u) * v, depth + .01 * (1 - v * v));
    if (this.touring && p.lod < 2 && ['lamp_tail', 'lamp_brake', 'lamp_indicator', 'lamp_reverse'].includes(mat)) {
      // A rolled edge darkens each lens. The ridges are narrow enough to disappear on the next drawing.
      const out = mul(Z, f), flutes = p.lod ? count : max(count, Math.round((stop - start) * 42));
      p.skin(lamps, mat, flutes, [-1, -.8, -.52, 0, .52, .8, 1], at, out);
      const colour = p.node(lamps).parts.at(-1)!.color!;
      for (let i = 0; i < colour.length; i += 4) {
        const col = (i / 4) % (flutes + 1), row = Math.floor(i / 4 / (flutes + 1));
        const shade = [0.31, .79, 1, .83, 1, .75, .29][row] * (col === 0 || col === flutes ? .43 : col % 2 ? .72 : 1);
        colour[i] = Math.round(colour[i] * shade);
      }
      if (!p.lod) p.skin(lamps, 'lamp_glass', count, [-1, -.69, 0, .69, 1], (u, v) => plus(at(u, v), out, .002 + .004 * (1 - v * v)), out);
      return;
    }
    p.skin(lamps, mat, count, [-1, -.827, 0, .826, 1], at, mul(Z, f));
    if (mat !== black) return;
    for (const q of sides) p.skin(lamps, black, count, [0, 1], (u, v) => plus(at(u, q), Z, -f * v * (depth + .023)), mul(Y, q));
  }
  pod(p: Press, at: V) {
    const name = 'lamp_pod', axis = mul(Z, -1), n = p.count(20, 12, 8);
    const k = this.d.podScale ?? 1;
    const turn = (finish: string, profile: number[][]) => p.lathe(name, finish, at, axis, profile.map(([z, r]) => [z * k, r * k]), n);
    turn(this.d.podShell ?? black, [[-.136, .039], [-.066, .089], [-.009, .0935]]);
    turn(chrome, [[-.009, .094], [.005, .094], [.008, .085], [.006, .081]]);
    if (this.d.covers) {
      // Amber covers with two retaining bars and a crimped rim.
      turn('lamp_drive', [[.005, .086], [.016, .081], [.014, .074], [.019, .069], [.022, .0001]]);
      if (!p.lod) {
        turn('lamp_glass', [[.015, .078], [.021, .064], [.025, .0001]]);
        for (const s of sides) p.box(name, chrome, plus(at, [s * .077 * k, 0, -.019 * k]), [.012, .068, .017], .005);
      }
      for (const y of [-.026, .026]) p.box(name, dark, plus(at, [0, y * k, -.026 * k]), [.151 * k, .005, .006]);
    } else if (this.touring) {
      reflector(p, name, plus(at, axis, .004 * k), axis, .083 * k, 'lamp_drive');
    } else {
      turn('lamp_drive', [[0, .083], [-.019, .0001]]);
      turn('lamp_glass', [[.006, .085], [.014, .049], [.015, .0001]]);
      if (!p.lod) p.tube(name, chrome, plus(at, Z, .023 * k), plus(at, Z, -.004 * k), .012 * k, 10, true);
    }
    p.tube(name, black, plus(at, [0, -.111 * k, .079 * k]), plus(at, [0, -.072 * k, .049 * k]), .02 * k, 7);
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
  const dir = 'assets/car/' + d.id + '/', shell = new Shell(d, true), { spec } = shell;
  const paired = ([x, y, z]: V): V[] => sides.map(s => [s * x, y, z]);
  mkdirSync(dir + 'tex', { recursive: true });
  for (const lod of [0, 1, 2]) {
    const p = new Press(lod), suffix = lod ? '_lod' + lod : '';
    for (const s of sides) shell.sides(p, s);
    shell.frame(p); shell.ends(p); d.finish(p, shell);
    for (const at of d.pods.flatMap(paired)) shell.pod(p, at);
    running(p, shell.axle, spec.track / 2, spec.radius, spec.tyre, d.spokes, d.base - .207, d);
    wheelTrim(p, spec, d);
    await cockpit(p, suffix, spec.eye[1] - 1.075, d.cabin);
    p.write(dir + 'car' + suffix + '.glb');
  }
  shell.shadow(dir);
  const json = { eye: spec.eye, lamps: { head: paired(d.head), drive: d.fog ? paired(d.fog(shell)) : d.pods.flatMap(paired) }, exhaust: spec.pipes, brake: paired(d.brake) };
  await Bun.write(dir + 'car.json', JSON.stringify(json, null, 1));
  const badge = makerOf(d.id);
  const panel = { id: d.id, touring: true, mirrorInk: d.mirrorInk, cabin: d.cabin, electric: spec.electric, badge: badge && [badge.sign, badge.ink, badge.light], plate: d.plate, legend: d.legend, maker: spec.maker.toUpperCase(), name: spec.name.toUpperCase(), limit: spec.limit };
  const pictures = Bun.spawnSync(['python3', 'art/range/paint.py', JSON.stringify(panel), ...process.argv.slice(2)], { stderr: 'inherit' });
  if (pictures.exitCode) throw new Error('paint');
}
