/** Fittings in front of, and around, a seated driver. Draw at eye [.335, 1.075, .13].
 * The shell lifts the whole assembly afterwards. Colours are sRGB, measurements in metres. */
import { Press, type Surface, type V, type UV, O, X, Y, Z, steps, plus, mul, mix } from './press.ts';

const { sin, cos, PI } = Math;
const slope = 22 * PI / 180, up: V = [0, cos(slope), -sin(slope)], out: V = [0, sin(slope), cos(slope)];
const flat = [X, Y, Z], tilted = [X, up, out], sides = [-1, 1];
const inside = 'interior', bright = 'metal_bright', trim = 'trim';
type Clock = [x: number, y: number, z: number, radius: number];
type Rect = [x: number, y: number, width: number, height: number];
export interface Cabin {
  colours: {
    pad: string; fascia: string; edge: string; roof: string; seat: string; side: string;
    rim: string; glove: string; stitch: string; suit: string; belt: string;
  };
  wheel: {
    radius: number; grip: number; spokes: number[]; hub: number; metal?: boolean; flat?: number;
    band?: number; ring?: boolean; depth?: number;
    boss?: [width: number, height: number]; grips?: Swatch;
  };
  clocks: {
    revs: Clock; speed: Clock; ink: string; ground: string; needle: string; ring?: boolean;
    dots?: boolean; counterInk?: string; gauges?: ('bar' | 'oil' | 'water' | 'fuel' | 'volts' | 'amps')[];
    ribbon?: number; trip: 'drums' | 'bars'; small?: 'terrain' | 'boost' | 'motor';
  };
  /** An open body supplies its own seats, side panels and roll bars. */
  open?: boolean;
  /** Distance to the demisters as a share of the space between glass and shelf. */
  outlets?: number;
  /** How far the panel under the demisters reaches towards the doors. All the way without this. */
  apron?: number;
  /** Across the scuttle from -1 to 1, then 0 at the glass to 1 by the driver, then height above the skin. */
  underGlass?: (p: Press, at: (u: number, v: number, h: number) => V) => void;
  /** Mirror centre, in the kit coordinates. Its stalk ends under the roof. */
  mirror: V; width?: number; roof: V; cage?: number; post?: [V, V]; head?: number;
  /** Half the width of the roll bar behind the seats, at the roof. Narrower where the side glass leans in a lot. */
  hoop?: number;
  /** Inside of the door at the foot of the glass, measured from the centre line and floor. */
  card?: [width: number, sill: number];
  /** Recess the lining beside the driver's elbow and put a short door pull further forward. */
  pull?: boolean;
  /** Broad shapes at every distance, then the little things seen only close up. */
  board: (cab: Dash) => void; details: (cab: Dash) => void;
}

// Vertical strips on the same hide as the hands. The bottom row is a paint box for little fittings.
const cloth = { pad: 40, fascia: 120, edge: 200, roof: 280, seat: 366, side: 461, rim: 589, glove: 734, stitch: 848 };
type Swatch = keyof typeof cloth | number;
export const dye = (i: number): UV => () => [(i + .5) / 8, .954];
export function hide(colour: Swatch): UV {
  return typeof colour === 'number' ? dye(colour) :
    ([x, y, z]) => [.5 + 1.29 * x + .85 * z, cloth[colour] / 1024 + (colour === 'pad' ? Math.max(-.031, Math.min(.031, .123 * (y - .844) - .084 * (z + .496))) : .022 * (y - .75) + .012 * z)];
}
export function lining(p: Press, cabin: Cabin | undefined, xs: number[], surface: Surface) {
  p.skin(inside, cabin ? inside : trim, xs, 5, surface, mul(Y, -1),
    cabin ? (_, u, v) => [.5 + .5 * u, (259 + v * 42) / 1024] : undefined);
}

/** Window rubbers collect rain on the outside only. Keep the same edge on the dry side
 * of each seal, a couple of millimetres behind it. Only the nearest shape is seen from inside. */
export function surround(p: Press, cabin: Cabin | undefined, name: string, material: string,
  u: number | number[], v: number | number[], at: Surface, out: V, uv?: UV) {
  p.skin(name, material, u, v, at, out, uv);
  if (cabin && !p.lod && material === trim)
    p.skin(name, inside, u, v, (x, y) => plus(at(x, y), out, -.002), mul(out, -1), hide(0));
}

/** The scuttle keeps the same outline as before. In the nearest shape cut two rows of demister slots into it. */
export function scuttle(p: Press, cabin: Cabin | undefined, count: number, surface: Surface) {
  const across = steps(count, -1, 1);
  p.skin('body', cabin ? inside : trim, across, 1, surface, Y,
    cabin ? (_, u, v) => [.5 + u, (.012 + v * .054)] : undefined);
  const at = cabin?.outlets;
  if (p.lod || !cabin || (!at && !cabin.underGlass)) return;
  // Close the gap under the glass where the passenger shelf sits low.
  const wide = cabin.apron ?? 1;
  p.skin('body', inside, across, 1, (u, v) => { const [x, y, z] = surface(u, 1); return [x * wide, y - .11 * v, z]; }, Z, hide('pad'));
  // Interpolate across the actual facets under the glass, including those on a crowned bonnet.
  const point = (x: number, v: number, h = .003) => {
    const i = Math.min(count - 1, Math.floor(x));
    return plus(mix(surface(across[i], v), surface(across[i + 1], v), x - i), Y, h);
  };
  cabin.underGlass?.(p, (u, v, h) => point(count / 2 * (1 + u), v, h));
  if (!at) return;
  for (const s of sides) {
    const span = (r: number) => count / 2 * (1 + s * r);
    for (let i = 0; i < 3; i++) {
      const v = at + (i - 1) * .033;
      p.skin('body', inside, steps(12, span(.096), span(.771)), [v, v + .019], point, Y, hide(0), .67);
    }
  }
}

function wheel(p: Press, { radius, grip, spokes, hub, metal, band, flat: foot, ring, depth, grips, boss }: Cabin['wheel']) {
  const name = 'steering_wheel', w = p.node(name), hands = p.node('hands');
  w.parts = [];
  // Draw in the plane of the wheel, with Z along the column. The old gloves have Y along it.
  w.translation = O;
  w.rotation = [-sin(slope / 2), 0, 0, cos(slope / 2)];
  const n = p.count(64, 28, 12), m = p.count(10, 5, 3), high = (u: number) => {
    const y = sin(u);
    return foot && y < -foot ? -foot / y : 1;
  };
  const at = (u: number, v: number, extra = 0): V => {
    const r = radius * high(u) + (grip + extra) * cos(v);
    return [cos(u) * r, sin(u) * r, (grip + extra) * sin(v)];
  };
  const across = steps(n, 0, 2 * PI), round = steps(m, 0, 2 * PI);
  p.skin(name, inside, across, round, at, (u, v) => [cos(u) * cos(v), sin(u) * cos(v), sin(v)],
    (_, u, v) => [u / PI * 1.5, (.5 + v / (2 * PI)) * .127 + .448], 1, true);
  const wrap = (angle: number, span: number, colour: Swatch, rows: number) => {
    p.skin(name, inside, steps(rows, angle - span, angle + span), round, (a, b) => at(a, b, .0009),
      (a, b) => [cos(a) * cos(b), sin(a) * cos(b), sin(b)], hide(colour));
  };
  if (!p.lod && band) wrap(PI / 2, band, 'edge', 4);
  if (!p.lod && grips !== undefined) for (const a of [.2, PI - .2]) wrap(a, .54, grips, 14);
  for (const deg of spokes) {
    const a = deg * PI / 180, d: V = [cos(a), sin(a), 0], side: V = [-sin(a), cos(a), 0];
    const end = radius * high(a), wide = metal ? .014 : .022;
    const span = (u: number, v: number) => plus(plus([0, 0, -.004], d, hub * .6 + v * (end - hub * .6)), side, u * wide * (1.52 - .67 * v));
    const mat = metal ? bright : inside;
    p.skin(name, mat, [-1, 1], 1, span, Z, metal ? undefined : hide('pad'));
    if (!p.lod) {
      for (const s of sides) p.skin(name, mat, 1, 1, (u, v) => plus(span(s, u), Z, -.012 * v), mul(side, s), metal ? undefined : hide('rim'));
      p.skin(name, mat, [-1, 1], 1, (u, v) => plus(span(u, v), Z, -.012), mul(Z, -1), metal ? undefined : hide('rim'));
      if (metal) for (const v of [.38, .61]) p.tube(name, trim, span(0, v), plus(span(0, v), Z, .001), wide * .43, 8, true);
      else p.skin(name, inside, [-.75, -.55], [.17, .86], (u, v) => plus(span(u, v), Z, .001), Z, hide('edge'));
    }
  }
  if (!p.lod && ring) p.lathe(name, bright, O, Z, [[-.006, .074], [-.002, .076], [.002, .073], [-.002, .07], [-.006, .073]], 44);
  const turns = p.count(28, 10, 5);
  p.lathe(name, inside, O, Z, p.lod ? [[-.021, hub], [.009, hub], [.009, .0001]] :
    [[-.034, hub * .76], [-.018, hub], [.005, hub], [.011, hub * .88], [.011, .0001]], turns, hide('pad'));
  if (!p.lod) {
    if (boss) p.box(name, inside, [0, 0, -.009], [boss[0], boss[1], .037], .015, hide('rim'));
    const r = Math.min(hub * .77, .033);
    p.lathe(name, bright, O, Z, [[.008, r * 1.08], [.013, r * 1.04], [.013, r * .97]], turns);
    p.lathe(name, 'plate', O, Z, [[.012, r], [.012, .0001]], turns, ([x, y]) => [(640 + x / r * 99) / 1024, (640 - y / r * 99) / 1024]);
  }
  // Moving the whole hand and sleeve together keeps all the joints in their original frames.
  w.translation = hands.translation = [.335, .993 - radius * up[1], depth ?? -.205];
  const shift = radius - .175, angle = 16 * PI / 180;
  for (const { position: a } of hands.parts) for (let i = 0; i < a.length; i += 3) {
    a[i] += Math.sign(a[i]) * shift * cos(angle);
    a[i + 2] -= shift * sin(angle);
  }
  p.tube(inside, trim, [.335, .734, -.507], plus(w.translation, out, -.021), .033, p.count(16, 6, 4));
}

function furniture(p: Press, d: Cabin) {
  const hoop = d.hoop ?? .562;
  const seat = (at: V, size: V, c: Swatch, angle = 0) => p.box(inside, inside, at, size, p.lod ? 0 : .038, hide(c),
    angle ? [X, [0, cos(angle), sin(angle)], [0, -sin(angle), cos(angle)]] : flat, .9);
  seat([0, .621, 1.073], [1.33, .368, .415], 'pad');
  seat([0, .365, .15], [.19, .183, 1.37], 'side');
  for (const s of sides) {
    const x = .335 * s, top = d.head ?? 1.093;
    seat([x, .388, .107], [.471, .167, .502], 'side');
    seat([x, .747, .405], [.459, .657, .145], 'seat', .19);
    seat([x, top, .474], [.28, .191, .123], 'side', .19);
    if (!p.lod) {
      for (const a of sides) {
        seat([x + .186 * a, .774, .322], [.088, .54, .12], 'side', .19);
        p.box(inside, 'harness', [x + .086 * a, .992, .46], [.058, .032, .285], .008);
        p.tube(inside, 'harness', [x + .086 * a, .995, .565], [x + .084 * a, .702, .964], .018);
      }
      p.box(inside, inside, [x, top, .412], [.207, .035, .011], 0, hide('edge'));
    }
    const [width, sill] = d.card ?? [.672, .826];
    const lining = (v: number) => d.pull && v < 1 ? width - .029 + .039 * Math.min(1, v / .6) : width - .029 * (1 - v);
    p.skin(inside, inside, p.count(14, 9, 6), p.count(5, 3, 2),
      (u, v) => [s * lining(v), .274 + (sill - .274) * v, -.707 + 1.726 * u], mul(X, -s), hide('side'), .78);
    if (!p.lod) {
      // The wide doors come in at the hinge to meet the ends of the fascia.
      if (width > .71) p.box(inside, inside, [s * ((width + .676) / 2), sill - .12, -.568],
        [width - .65, .24, .196], .022, hide('pad'));
      if (d.pull) {
        p.box(inside, inside, [s * (width - .003), sill - .016, .131], [.018, .044, 1.409], .006, hide('pad'));
        p.box(inside, inside, [s * (width - .012), sill - .021, .131], [.006, .012, 1.37], 0, hide('edge'));
        p.box(inside, inside, [s * (width - .019), sill - .19, -.238], [.062, .034, .218], .01, hide('seat'));
      } else {
        p.box(inside, inside, [s * (width - .014), sill - .031, .131], [.041, .078, 1.409], .012, hide('pad'));
        p.box(inside, inside, [s * (width - .035), sill - .048, .131], [.007, .012, 1.37], 0, hide('edge'));
        p.box(inside, inside, [s * (width - .037), sill - .211, .15], [.05, .033, .42], .01, hide('seat'));
      }
    }
    const cage = (a: V, b: V, r = .017) => p.tube('cage', 'cage', a, b, r);
    const [bend, base] = d.post ?? [[d.cage ?? .558, 1.247, -.218], [.65, .807, -.571]];
    const knee: V = [s * bend[0], bend[1], bend[2]], foot: V = [s * base[0], base[1], base[2]];
    const rear: V = [s * hoop, 1.247, .563];
    cage([s * .647, .284, .595], rear); cage(rear, knee);
    cage([s * (hoop - .01), 1.2, .572], [-s * .555, .739, 1.265]);
    cage(rear, [s * .598, .78, 1.262]); cage(knee, foot, .014);
    if (!p.lod) {
      const wrap = (a: V, b: V, l: number, r: number, c: Swatch, size: number) =>
        p.lathe('cage', inside, mix(a, b, l), plus(b, a, -1), [[0, size], [Math.hypot(...plus(b, a, -1)) * (r - l), size]], 12, hide(c));
      wrap(rear, knee, .35, 1.012, 0, .019);
      wrap(knee, foot, -.016, .81, 0, .018);
      wrap(knee, foot, .78, .815, 'edge', .0185);
    }
  }
  p.tube('cage', 'cage', [-hoop - .002, 1.247, .562], [hoop + .002, 1.247, .562], .018);
}

function mirror(p: Press, d: Cabin) {
  const width = d.width ?? .216;
  const axes: V[] = [[.981, 0, -.195], Y, [.195, 0, .981]];
  p.tube(inside, trim, d.roof, plus(d.mirror, [0, .028, -.009]), .0075);
  p.box(inside, inside, d.roof, [.055, .026, .042], .01, hide(0));
  p.box(inside, inside, d.mirror, [width, .066, .023], .011, hide(0), axes);
  p.box(inside, 'mirror', plus(d.mirror, axes[2], .012), [width - .019, .05, .003], .001, undefined, axes);
}

/** A panel leans back with the needles. Broad caps use the same height above the floor whichever shell carries them. */
export class Dash {
  constructor(readonly p: Press, readonly d: Cabin) {}
  pad(at: V, size: V, c: Swatch, radius = 0, lean = false) {
    this.p.box(inside, inside, at, size, this.p.lod ? 0 : radius, hide(c), lean ? tilted : flat);
  }
  /** A rolled top edge. From left to right give x, height, and reach towards the seats. */
  shelf(sections: V[], bottom: number, c: Swatch, lip: Swatch, edge = .021) {
    const { p } = this;
    const line = (u: number, dy: number, dz: number): V => {
      const [x, y, z] = sections[u]; return [x, y + dy, z + dz];
    };
    const span = sections.map((_, i) => i);
    p.skin(inside, inside, span, 1, (u, v) => v ? line(u, 0, -edge) : [sections[u][0], .796, -.686], Y, hide(c));
    const curve = p.lod ? [0, PI / 2] : steps(4, 0, PI / 2);
    p.skin(inside, inside, span, curve, (u, a) => line(u, edge * (cos(a) - 1), edge * (sin(a) - 1)), [0, 1, 1], hide(c));
    p.skin(inside, inside, span, 1, (u, v) => v ? [sections[u][0], bottom, sections[u][2]] : line(u, -edge, 0), Z, hide(lip));
  }
  panel(at: V, w: number, h: number, [x, y, width, height]: Rect, material = 'dash') {
    this.p.skin(inside, material, 1, 1, (u, v) => plus(plus(at, X, w * (u - .5)), up, h * (.5 - v)), out,
      (_, u, v) => [(x + u * width) / 1024, (y + v * height) / 1024]);
  }
  /** An instrument in its own pot, or flush under one piece of glass. */
  dial(at: V, rad: number, [left, top, size]: number[], bezel: Swatch | 'chrome' | null = 'chrome', long = .084) {
    const { p } = this, n = p.count(32, 12, 6);
    if (bezel !== null) {
      p.lathe(inside, inside, at, out, [[-long, rad + .006], [.004, rad + .006], [.005, rad - .001]], n, hide(0));
      if (!p.lod) p.lathe(inside, bezel === 'chrome' ? bright : inside, at, out,
        [[.004, rad + .004], [.007, rad + .002], [.006, rad - .001]], n, bezel === 'chrome' ? undefined : hide(bezel));
    }
    p.lathe(inside, 'dash', at, out, [[.001, rad], [.001, .0001]], n, ([x, y, z]) => [
      (left + size / 2 * (1 + (x - at[0]) / rad)) / 1024, (top + size / 2 * (1 - ((y - at[1]) * up[1] + (z - at[2]) * up[2]) / rad)) / 1024]);
  }
  clock(name: 'rpm' | 'speed', bezel?: Swatch | 'chrome' | null, long?: number) {
    const rpm = name === 'rpm', [x, y, z, r] = rpm ? this.d.clocks.revs : this.d.clocks.speed;
    const n = this.p.node('needle_' + name);
    n.translation = [x, y, z];
    const scale = r / (rpm ? .052 : .039);
    for (const part of n.parts) for (let i = 0; i < part.position.length; i += 3) {
      part.position[i] *= scale;
      part.position[i + 2] *= scale;
    }
    this.dial(n.translation, r, [rpm ? 0 : 384, 0, 384], bezel, long);
  }
  trip(at: V, w: number, c: Swatch, inset = true) {
    const h = w * .526;
    if (inset) this.pad(plus(at, out, -.018), [w + .018, h + .018, .034], c, .009, true);
    this.panel(at, w, h, [4, 650, 480, 252]);
  }
  vent(at: V, w: number, h: number, bars = 4) {
    this.pad(at, [w, h, .014], 0, .006, true);
    for (let i = 1; i < bars; i++) this.pad(plus(plus(at, out, .009), up, (i / bars - .5) * h), [w - .007, .004, .008], 'side', 0, true);
  }
  knob(at: V, r: number, c: Swatch) {
    this.p.lathe(inside, bright, at, out, [[-.012, r], [.003, r], [.005, r * .7]], 14);
    this.p.lathe(inside, inside, at, out, [[.001, r * .64], [.012, r * .81], [.015, r * .73], [.015, .0001]], 14, hide(c));
  }
}

export function fitCabin(p: Press, d: Cabin) {
  if (!d.open) furniture(p, d);
  if (!p.lod) mirror(p, d);
  wheel(p, d.wheel);
  const dash = new Dash(p, d);
  d.board(dash);
  if (!p.lod) d.details(dash);
  // A fitting can share a drawing with an outside part, but never its weathering.
  // Keep the enamel chart. Use the silver and charcoal chips for rims, stalks and switches.
  for (const [name, n] of p.nodes) if (name === inside || name === 'steering_wheel' || name.startsWith('wobble_')) {
    for (const part of n.parts) {
      if (part.material === 'plate') part.material = 'dash';
      if (part.material !== trim && !part.material.startsWith('metal_')) continue;
      const uv = dye(part.material === bright ? 4 : 0)(O, 0, 0);
      part.material = inside;
      part.uv = new Float32Array(part.position.length / 3 * 2);
      for (let i = 0; i < part.uv.length; i += 2) part.uv.set(uv, i);
    }
  }
}
