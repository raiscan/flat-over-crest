/** A two-seater with a separate rear deck. Stations on both screens run from the belt up to the gutter.
 * The shut lines at the foot of the screens are shared with the bonnet and the engine cover. */
import { Press, type V, X, Y, mix, mul, plus, steps } from './press.ts';
import { body, paint, black, dark, chrome, sides, tag } from './touring.ts';
import { Sport, type Profile, plan, side, clamp } from './sport.ts';
import { lining, scuttle, surround } from './cabin.ts';

const { sin, PI, abs, min, max } = Math;
interface Section extends Omit<Profile, 'finish' | 'deck'> {
  /** Heel of the back window, radius of the turn in plan, curve across the roof. */
  heel: number; bow: number; camber: number;
  /** Bright insert in the rubber around both screens. */
  brightwork?: boolean;
  /** Rise of the sheet above the line joining the tops of the wings. */
  bonnet: (u: number, t: number) => number;
  deck: (u: number, t: number) => number;
  finish: (p: Press, car: Coupe) => void;
}

export class Coupe extends Sport {
  constructor(readonly c: Section) {
    const { deck, ...shell } = c;
    super({ ...shell, finish: p => c.finish(p, this) });
  }

  // Use the same bow in the glass and its frame.
  pane(f: number, u: number, t: number): V {
    const { c } = this, fore = f < 0;
    const z = this.post(f, t), w = this.span(z, t), bow = fore ? .116 : c.bow;
    const rise = fore ? c.bonnet(u, 1) : c.deck(u, 0);
    return [u * w, this.line(z, t) + rise * (1 - t) + this.arch(u) * t,
      z + f * ((1 - t) * bow + t * .082) * (1 - u * u)];
  }
  post(f: number, t: number) {
    const { c } = this;
    return (1 - t) * (f < 0 ? c.screen : c.heel) + t * (f < 0 ? c.brow : c.peak) + f * .039 * sin(t * PI);
  }
  span(z: number, t: number) { return this.rimWidth(z) * (1 - t) + this.c.crown * t + .024 * sin(PI * t); }
  line(z: number, t: number) { return this.c.waist(z) * (1 - t) + this.c.roof(z) * t; }
  arch(u: number) { return this.c.camber * (1 - .44 * u * u - .56 * u ** 6); }
  roof(u: number, t: number): V {
    const { c } = this, z = c.brow * (1 - t) + c.peak * t;
    return [c.crown * u, c.roof(z) + this.arch(u), z + .082 * (2 * t - 1) * (1 - u * u)];
  }
  lid(u: number, t: number): V {
    const { c } = this, z = this.front * (1 - t) + c.screen * t;
    return [u * this.rimWidth(z), c.waist(z) + c.bonnet(u, t), (c.nose + this.bend(u)) * (1 - t) + (c.screen - .116 * (1 - u * u)) * t];
  }
  deck(u: number, t: number): V {
    const { c } = this, z = c.heel * (1 - t) + this.rear * t;
    return [u * this.rimWidth(z), c.waist(z) + c.deck(u, t), (c.heel + c.bow * (1 - u * u)) * (1 - t) + (c.tail - this.bend(u)) * t];
  }
  glaze(p: Press, f: number, n: number, m: number) {
    const pane = (u: number, v: number) => this.pane(f, u, v);
    const paneStrip = (mat: string, a: number, b: number, l: number, r: number) =>
      surround(p, this.c.cabin, mat === 'glass' ? mat : body, mat, steps(abs(b - a) > 1 ? n : 2, a, b), steps(r - l > .5 ? m : 1, l, r),
        pane, [0, .69, f], mat === paint ? plan : undefined);
    paneStrip('glass', -.915, .915, .065, .915);
    for (const s of sides) {
      paneStrip(black, .915 * s, .944 * s, 0, 1);
      paneStrip(paint, .944 * s, s, 0, 1);
    }
    paneStrip(black, -.915, .915, 0, .065); paneStrip(black, -.915, .915, .915, 1);
    if (!p.lod && this.c.brightwork) {
      const edge = (u: number, t: number) => plus(pane(u, t), [0, .65, f], .004);
      for (const s of sides) {
        p.skin(body, chrome, [.922 * s, .935 * s], m, edge, [0, .69, f]);
        p.skin(body, chrome, steps(n, -.929, .929), s < 0 ? [.029, .045] : [.939, .955], edge, [0, .69, f]);
      }
    }
  }
  frame(p: Press) {
    const { c } = this, n = p.count(24, 12, 6), m = p.count(11, 6, 4);
    for (const f of sides) {
      const pane = (u: number, v: number) => this.pane(f, u, v);
      this.glaze(p, f, n, m);
      if (f < 0) for (const s of sides) {
        const node = 'wiper_' + tag(s), u = s > 0 ? .818 : .012;
        const on = (v: number, h: number) => plus(pane(u - v, h), Y, .013);
        const at = on(0, .041); p.node(node, at);
        p.tube(node, black, plus(at, Y, -.021), at, .016, 8, true);
        p.tube(node, dark, at, on(.393, .099), .007);
        p.tube(node, black, on(.12, .069), on(.706, .109), .008);
      }
      const sheet = f < 0 ? this.lid.bind(this) : this.deck.bind(this);
      const name = f < 0 ? 'bonnet' : 'bootlid', w = f < 0 ? .742 : .696, rows = p.count(16, 8, 4);
      // Roll three edges into the reveal. The last few millimetres catch a line
      // of light round the lid, including where it closes against the nose or tail.
      const edge = p.lod === 2 ? 0 : .012, gap = edge ? .008 / (f < 0 ? c.screen - c.nose : c.tail - c.heel) : 0;
      const span = steps(n, edge - w, w - edge), row = steps(rows, f < 0 ? 2 * gap : 0, f < 0 ? 1 : 1 - 2 * gap);
      if (edge) { span.push(w); span.unshift(-w); }
      const tip = f < 0 ? gap : 1 - gap;
      if (gap) {
        if (f < 0) row.unshift(tip); else row.push(tip);
        p.skin(body, black, span, [f < 0 ? 0 : 1, tip], (u, t) => plus(sheet(u, t), Y, t === tip ? -.004 : 0), Y);
      }
      const roll = (u: number, t: number) => plus(sheet(u, t), Y, edge && (abs(u) === w || t === tip) ? -.004 : 0);
      p.skin(name, paint, span, row, roll, Y, plan);
      for (const s of sides) {
        p.skin(body, black, [s * w, s * (w + .009)], rows, roll, Y);
        p.skin(body, paint, steps(p.count(8, 4, 2), s * (w + .009), s), rows, sheet, Y, plan);
        if (f < 0 && p.lod < 2) {
          const pin = sheet(s * .625, .188);
          p.tube('pins', chrome, plus(pin, Y, -.012), plus(pin, Y, .007), .022, 10, true);
          p.tube('pins', dark, pin, plus(pin, Y, .017), .007, 6, true);
          if (!p.lod) {
            p.tube('pins', chrome, plus(pin, [-.023, .012, -.006]), plus(pin, [.023, .012, .006]), .0024, 5);
            for (const h of sides) p.tube('pins', dark, plus(pin, [0, .004, .017 * h]), plus(pin, [0, .009, .017 * h]), .003, 6, true);
          }
        }
      }
    }
    const cap = (u: number, v: number) => this.roof(u, v);
    p.skin(body, paint, steps(n, -1, 1), m, cap, Y, plan);
    lining(p, c.cabin, steps(8, -1, 1), (u, v) => plus(cap(u, v), Y, -.019));
    for (const s of sides) {
      type Edge = (t: number) => number;
      const a: Edge = t => this.post(-1, t), b: Edge = t => this.post(1, t);
      const start: Edge = t => a(t) + .053 + .051 * t ** 5;
      const end: Edge = t => b(t) - (1 - t) * c.pillar[0] - t * c.pillar[1] - .042 * t ** 4;
      const at = (z: number, t: number): V => [s * this.span(z, t), this.line(z, t), z];
      const strip = (mat: string, l: Edge, r: Edge, bottom = 0, top = 1, count = 2) =>
        surround(p, c.cabin, mat === 'glass' ? mat : body, mat, count, steps(top - bottom > .35 ? m : 1, bottom, top), (u, t) =>
          at(l(t) * (1 - u) + r(t) * u, t), mul(X, s), mat === paint ? side(s) : undefined);
      const pane = (l: Edge, r: Edge) => {
        const inner = (t: number) => l(t) + .017 + .031 * (t * 2 - 1) ** 6;
        const outer = (t: number) => r(t) - .018 - .035 * (t * 2 - 1) ** 6;
        strip(black, l, inner, 0, .948); strip(black, outer, r, 0, .948);
        strip(black, inner, outer, 0, .051, m); strip('glass', inner, outer, .051, .906, m);
        strip(black, inner, outer, .906, .948, m); strip(paint, l, r, .948, 1, m);
      };
      strip(paint, a, start); strip(paint, end, b, 0, 1, 5);
      const jamb = (t: number) => c.jamb - .09 * t;
      if (end(1) > jamb(1) + .149) {
        pane(start, jamb); strip(black, jamb, t => jamb(t) + .044);
        pane(t => jamb(t) + .044, end);
      } else pane(start, end);
      if (p.lod < 2) p.run(body, c.brightwork ? chrome : dark, .007, steps(n, c.screen, c.heel).map(z => plus(at(z, .013), X, .002 * s)), 5);
    }
    // A closed scuttle, including when the bonnet is hanging from its hinges.
    scuttle(p, c.cabin, 12, (u, v) => mix(this.lid(u, 1),
      [u * .623, this.spec.eye[1] - .241, this.spec.eye[2] - .66], v));
    for (const [a, b] of [[this.front, c.screen], [c.heel, this.rear]]) {
      const h = min(c.waist(a), c.waist(b)) - .095;
      p.box(body, 'underbody', [0, (c.base + h) / 2, (a + b) / 2], [1.06, h - c.base, b - a], 0, undefined, undefined, .52);
    }
  }
  // Put the bottom of the backlight in the shadow. A hatch casts a triangle all the way to
  // the tail, but the load bed or the flat engine cover behind a short cab is in the sun.
  shadow(dir: string) {
    const p = new Press(2), { c, axle, half } = this, r = this.spec.radius;
    const zs = [c.nose, c.screen, c.brow, (c.brow + c.peak) / 2, c.peak, c.heel, c.tail];
    for (const s of sides) for (const step of [-1, -.71, -.33, 0, .33, .71, 1]) zs.push(s * axle + r * step);
    zs.sort((a, b) => a - b);
    const point = (u: number, z: number, level: number): V => {
      const diff = abs(abs(z) - axle), ground = r - Math.sqrt(max(0, r * r - diff * diff));
      const w = half - clamp((diff - r) * 6) * (half - this.width(z));
      if (!level) return [u * w, abs(u) < .71 ? c.base - .041 : min(c.base, ground), z];
      if (level === 1) return [u * w, min(c.waist(z) - .083, c.base + .346), z];
      const t = clamp(min((z - c.screen) / (c.brow - c.screen), (c.heel - z) / (c.heel - c.peak)));
      const h = z <= c.screen ? c.bonnet(u, (z - c.nose) / (c.screen - c.nose)) :
        z >= c.heel ? c.deck(u, (z - c.heel) / (c.tail - c.heel)) : this.arch(u);
      return [u * this.span(z, t), this.line(z, t) + h, z];
    };
    const span = [-1, -.81, -.67, 0, .67, .81, 1], levels = [0, 1, 2];
    for (const s of sides) {
      p.skin(body, paint, zs, levels, (z, v) => point(s, z, v), mul(X, s));
      p.skin(body, paint, span, zs, (u, z) => point(u, z, 1 + s), mul(Y, s));
      p.skin(body, paint, span, levels, (u, v) => point(u, s < 0 ? c.nose : c.tail, v), [0, 0, s]);
    }
    p.write(dir + 'car_proxy.glb');
  }
  fall() { return .013; }
  // The crossmember under the latch is the one part of the hatch too large for a tapered tail.
  ends(p: Press) {
    const parts = p.node(body).parts, start = parts.length;
    super.ends(p);
    const w = this.rimWidth(this.rear) - .039, h = this.c.waist(this.rear) - .055;
    for (const { position: xyz, material } of parts.slice(start)) if (material === 'underbody') {
      for (let i = 0; i < xyz.length; i += 3) {
        xyz[i] = Math.sign(xyz[i]) * min(abs(xyz[i]), w);
        xyz[i + 1] = min(xyz[i + 1], h);
      }
    }
  }
  async cabin(p: Press, suffix: string) {
    const { spec, c } = this, kit = new Press(p.lod), lift = spec.eye[1] - 1.075, shift = spec.eye[2] - .13, hoop = c.cabin?.hoop ?? .564;
    await super.cabin(kit, suffix);
    for (const [name, node] of kit.nodes) {
      node.translation[2] += shift;
      // Tuck the feet up into the footwell. Keep the reach, hands, shoulders and dial pivots together.
      for (const { position: xyz } of node.parts) for (let i = 0; i < xyz.length; i += 3) {
        const x = xyz[i] + node.translation[0], y = xyz[i + 1] + node.translation[1], z = xyz[i + 2] + node.translation[2];
        const low = c.base + .022;
        if (y < low + .154) xyz[i + 1] += .83 * (low + .154 - y) * clamp(-lift * 5);
        if (name === 'cage' || name === 'interior') {
          const high = clamp((y - c.waist(z)) / .32);
          const width = min(.716, this.rimWidth(z) - .037) * (1 - high) + (c.crown - .032) * high;
          if (name === 'cage' && c.cabin?.post && z < shift + .51) continue;
          const least = name === 'cage' ? hoop : .564;
          if (abs(x) > width && abs(x) > least) xyz[i] = Math.sign(x) * max(width, least) - node.translation[0];
          if (name === 'cage') {
            if (z > .52 + shift) xyz[i + 2] -= .32 * (z - .52 - shift);
            if (z < shift - .1) xyz[i + 2] += (c.brow + .237 - shift) * high;
            if (y > c.roof(z) - .042) xyz[i + 1] = c.roof(z) - .042 - node.translation[1];
          }
        }
      }
      if (name === 'interior') {
        for (const part of node.parts) for (let i = 0; i < part.position.length; i++) part.position[i] += node.translation[i % 3];
        p.node(name).parts.push(...node.parts);
      } else p.nodes.set(name, node);
    }
  }
}
