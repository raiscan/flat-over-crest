/** The shell clips onto the frame. On Stilts it can also carry a working turbine. */
import type { BodySound, Step, Steps } from '../../shared/monster-sound.ts';
import { add, Kit, normal, sub, tau, type V, type Pair, type Monster } from './kit.ts';
import { outline, paper, Signs, type Sign } from './sign.ts';
import { bumpLights, marks, type Name } from './names.ts';

export type { V, Pair, Monster, Sign, Step, Steps };
export interface Body extends BodySound {
  id: string;
  name: string;
  frames: readonly Monster[];
  line?: string;
  say?: string;
  rim?: 'primary' | 'secondary' | 'accent';
  /** The body's three colours before the owner paints it. */
  paint?: readonly [primary: string, secondary: string, accent: string];
  draw(k: BodyKit): void;
}
export type Face = 'left' | 'right' | 'front' | 'back' | 'top';
export interface Motion {
  /** Thrust and temperature at the nozzle, both 0 to 1. */
  burn: number; heat: number;
  /** Seconds. Rear is +1 for full lock left, −1 right. Horn is 0 at rest and 0 to 1 through a trick. Spin is wheel angle in radians. */
  /** Metres above rest at the two front hubs. */
  frontLeft: number; frontRight: number;
  /** Seconds since the last clean bend began, Infinity before the first. Speed at entry, m/s. */
  bend: number; bendSpeed: number;
  /** Time from the last knock, Infinity before it. Speed felt at the body, m/s. */
  knock: number; knockSpeed: number;
  /** Lateral velocity in m/s, positive to the right of the truck. */ side: number;
  /** Radians nose up. Hard landings this run. Overtaken on the left (−1), right (+1) or nobody (0). */
  pitch: number; landings: number; pass: number; toots: number;
  /** Steering, from −1 at right lock to +1 at left lock. */ front: number; rear: number;
  time: number; horn: number; spin: number; rpm: number; throttle: number; speed: number; air: number; brake: number;
}
export type Spring = {
  /** Move this part and its children in the driving view, metres to the right, up and back. */ seatOffset?: V;
  /** Leave this part out when looking through the windscreen. */ outside?: boolean;
  /** Axis of the hinge. Default is X, like the jaw of a puppet. */ axis?: V;
  /** Radians at full throttle, 25 m/s and 1 g (forces in body coordinates). */
  throttle?: number; wind?: number; force?: V;
  /** Flutter at speed, radians. */ flutter?: number;
  /** Natural frequency, damping ratio and maximum angle each way. */ hz?: number; damping?: number; limit?: number;
  /** Radians at full rear lock, and at the height of a trick. Delay and duration apply to the horn in seconds. */
  rear?: number; horn?: number; delay?: number; duration?: number;
  /** Follow the requested angle even while the truck is on display. */
  idle?: boolean;
  /** Any extra pull on the spring. For a freely turning wheel give a ratio as well. */
  move?: (m: Readonly<Motion>) => number; spin?: number; motor?: number; hop?: V;
  /** Steam or flame. Return 0 to hide it or a fraction of hop to show it. */
  exhaust?: (m: Readonly<Motion>) => number;
  /** A leaf or feather that keeps blowing away. Displacement in a second, right, up, back. */ drift?: V;
  /** Optional lower stop, e.g. 0 for a lid. The upper one is limit. Rattle when hitting a stop, chime on the way out. */
  low?: number; stop?: Steps; off?: Steps;
  /** Travel with a front hub. Draw at full bump, left or right. */
  frontHub?: -1 | 1;
  /** Ride on a previous hinge. Reveal after the named part comes off. */
  parent?: string; show?: string;
  /** The first, second, third … separate hit above the release speed. */
  hit?: number;
  /** Throw it clear. 'roll' is a rolling radius. Give 'float' for something light. */
  toss?: V; roll?: number; float?: boolean;
  /** Tip on its side by the first bounce. Radians around local Z before spinning about X. */
  lay?: number;
  /** Impact speed at which a clip breaks. Fall open, then lose it altogether. */ hang?: number; lose?: number;
};
export type Hinge = { name: string; pin: V; axis: V; spec: Spring };
export const face = (side: number): Face => side < 0 ? 'left' : 'right';
const turns: Record<Face, V> = { left: [0, -Math.PI / 2, 0], right: [0, Math.PI / 2, 0], front: [0, Math.PI, 0], back: [0, 0, 0], top: [-Math.PI / 2, 0, 0] };
const silver = 'metal_bright', black = 'trim';
export class BodyKit extends Kit {
  constructor(id: Monster, lod: number, readonly signs = new Signs(), spec?: Kit['spec']) { super(id, lod, spec); }
  readonly hinges: Hinge[] = [];
  private labels: ReturnType<Signs['reserve']>[] = [];
  get roof() { return this.floor + 1.22; }
  get belt() { return this.floor + .419; }
  /** Top of the moving tyre at a section z. Include steering, a growing tread, lateral bulge and both ends of a rocking beam. */
  arch(z: number, low = this.floor - .39): number {
    const { radius: r, wheelbase, tyre } = this.spec, { lock, rear, bump, beam } = this.travel;
    const half = wheelbase * .5, w = tyre + .038, R = r + .043;
    for (const wheel of [-half, half + beam, half - beam]) {
      const d = Math.abs(z - wheel), yaw = Math.min(wheel < 0 ? lock : rear, Math.asin(Math.min(1, w / (d || .0001))));
      const reach = Math.max(0, (d - w * Math.sin(yaw)) / Math.cos(yaw));
      if (reach < R) low = Math.max(low, r + bump + (wheel > 0 && beam ? .19 : 0) + Math.sqrt(R * R - reach * reach));
    }
    return low;
  }
  /** The four pins are on every frame. The panel over them may be much wider. */
  get pins(): V[] { return [-1, 1].flatMap(s => [-.52, .52].map(z => [s * .52, this.floor, this.cab + z] as V)); }
  /** A floor and short steps in the clear space between the axles. */
  deck(mat = 'primary', width = 1.936, steps = true) {
    this.box(mat, [0, this.floor + .048, 0], [width, .096, 2 * this.tail - .075], .028);
    if (steps) {
      const start = -this.spec.wheelbase * .5 + 1, end = this.spec.wheelbase * .5 - this.travel.beam - .98;
      this.both(s => {
        this.box(mat, [s * (width * .5 - .076), this.floor - .118, .5 * (start + end)], [.14, .29, end - start], .042);
        this.box(silver, [s * (width * .5 - .013), this.floor - .274, .5 * (start + end)], [.171, .046, end - start - .05], .016);
      });
    }
    if (!this.lod) for (const p of this.pins) this.bolt(p, [0, -1, 0], .029);
  }
  /** A badge with a real back and an outward-facing printed side. */
  sign(side: Face, at: V, size: Pair, back: string, draw: (pen: Sign) => void) {
    const i = this.labels.length;
    this.labels.push(this.signs.reserve(back, size, draw));
    this.rotate(at, turns[side], () => this.box('sign_' + i, at, [size[0], size[1], .004]));
    return this.labels[i];
  }
  /** Lay a print across folds. Rows from the top down, each from the left as one looks at it. */
  drape(rows: V[][], size: Pair, back: string, draw: (pen: Sign) => void, thickness = .004) {
    const { x, y, w, h } = this.signs.reserve(back, size, draw);
    this.cloth(rows, thickness, x / paper, y / paper, w / paper, h / paper);
  }
  number(side: Face, at: V, width = .36, back = 'primary') {
    this.sign(side, at, [width, width * .693], back, pen => { pen.numbered = true; });
  }
  /** Width for a new sign, width and height for an existing one. Shape gives the rise in metres
   * from a grid in fractions of the panel, or 'cut' for a board on two brackets. */
  name(side: Face, at: V, width: number | Pair, id: Name, back = 'primary', shape?: 'cut' | ((u: number, v: number) => number)) {
    const size: Pair = typeof width === 'number' ? [width, width / marks[id][0]] : width;
    const draw = (p: Sign) => id === 'movinghouse' ? p.name(id, 0, 0, 100, 100) : p.name(id);
    if (shape) return this.rotate(at, turns[side], () => {
      const job = this.signs.reserve(back, size, draw), [x, y, z] = at;
      const steps = shape === 'cut' ? this.pick(96, 48, 24) : this.pick(32, 20, 10);
      const cut = shape === 'cut' ? outline(job, steps) : undefined, down = cut ? 1 : this.pick(6, 4, 2);
      const rows = Array.from({ length: down + 1 }, (_, j) => Array.from({ length: steps + 1 }, (_, i): V => {
        const u = i / steps, v = cut ? cut[j][i] : j / down;
        return [x + (u - .5) * size[0], y + (.5 - v) * size[1], z + (shape === 'cut' ? 0 : shape(u, v))];
      }));
      this.cloth(rows, cut ? .036 : .004, job.x / paper, job.y / paper, job.w / paper, job.h / paper, cut);
      if (cut) this.both(s => this.box('metal_dark', [x + s * size[0] * .27, y, z - .094], [.064, size[1] * .13, .136]));
    });
    const sign = this.sign(side, at, size, back, draw);
    if (id === 'nobumping') {
      const [, a, b, w, h] = sign.art.mark!, [x, y, z] = at, r = Math.min(size[0] * .005, size[1] * .03);
      this.rotate(at, turns[side], () => this.rotate(at, [Math.PI / 2, 0, 0], () => {
        bumpLights().forEach(([u, v], i) => {
          if (this.lod === 2 && i % 4) return;
          const l = x + ((a + u * w) / 100 - .5) * size[0], t = z + ((b + v * h) / 100 - .5) * size[1];
          this.oval('bulb_fff3bb', [l, y + .004, t], [r, .009, r], this.pick(6, 5, 3), this.lod ? 2 : 3);
        });
      }));
    }
  }
  /** A flap seen from behind or a rectangle of writing on the bonnet. */
  words(side: Face, at: V, size: Pair, words: string, back = 'primary', ink = 'secondary') {
    this.sign(side, at, size, back, pen => pen.text(ink, words, 4.5, 16, 91, 68, .064, 1.61));
  }
  plate(side: Face, at: V, word: string, width = .55, back = '#f9c541', ink = '#1b2226') {
    if (word.replace(/ /g, '').length > 7) throw Error('Seven letters or digits on a plate. Found ' + word);
    this.sign(side, at, [width, width * .247], back, pen => {
      pen.line(ink, 3, [2, 6], [98, 6], [98, 94], [2, 94], [2, 6]);
      pen.text(ink, word, 7, 22, 86, 56, 0, 1.45);
    });
  }
  /** Behind a panel hung on this hinge. It stays with the parent when the panel flies away. */
  reveal(key: string, draw: () => void) {
    const cover = this.hinges.find(p => p.name === 'spring_' + key);
    if (!cover?.spec.lose) throw Error('First give ' + key + ' an impact speed at which to come off.');
    this.spring('under_' + key, cover.pin, { show: key, parent: cover.spec.parent, limit: .001 }, draw);
  }
  /** A trailing flex. Draw the plug or the hook at the last point. */
  cable(key: string, points: V[], radius = .021, mat = 'rubber', end?: (tip: V) => void) {
    this.spring(key, points[0], { axis: [0, 1, 0], force: [-.32, .17, .08], rear: .37, flutter: .21, damping: .38, hz: 2.5, limit: .57 }, () => {
      this.path(mat, points, radius);
      end?.(points[points.length - 1]);
    });
  }
  /** Keep the printed face and its reverse with the part they were drawn on. */
  override finish() {
    const nodes = super.finish();
    nodes[0].name = 'shell';
    for (const node of nodes) for (const p of node.parts) if (p.material.startsWith('sign_')) {
      const { x, y, w, h } = this.labels[Number(p.material.slice(5))], uv = p.uv!;
      p.material = 'paint';
      for (let i = 0; i < 20; i++) { uv[i * 2] = 1 / 6; uv[i * 2 + 1] = .99; }
      uv.set([x, y + h, x + w, y + h, x + w, y, x, y].map(a => a / paper), 40);
    }
    return nodes;
  }
  spring(key: string, pin: V, spec: Spring, draw: () => void) {
    const name = 'spring_' + key;
    if (this.hinges.some(h => h.name === name)) throw Error('Name each hinge once. Found ' + key + ' twice.');
    if (this.onPin) throw Error('A hinge goes on the frame. Put ' + key + ' beside the first hinge.');
    if (this.onOutside) spec = { ...spec, outside: true };
    pin = this.point(pin);
    this.hinges.push({ name, pin, spec, axis: normal(this.direction(spec.axis ?? [1, 0, 0])) });
    this.part(name, pin, draw);
  }
  /** Sheet cut to a silhouette. The first path is the outline and any further paths are holes.
   * Slice at each corner. The pairs of intersections leave the holes empty. Each slice has its own two ends. */
  panel(mat: string, axis: 'x' | 'y' | 'z', at: number, thickness: number, ...paths: Pair[][]) {
    const heights = [...new Set(paths.flat().map(p => p[1]))].sort((a, b) => a - b);
    const t = thickness * .5, a = axis === 'z' ? -at : at;
    this.rotate([0, 0, 0], [axis === 'y' ? 0 : -Math.PI / 2, axis === 'x' ? -Math.PI / 2 : 0, 0], () => {
      for (let i = 1; i < heights.length; i++) {
        const lo = heights[i - 1], hi = heights[i], mid = (hi + lo) * .5, edges: Pair[] = [];
        if (hi - lo < .0001) continue;
        for (const path of paths) for (let j = 0; j < path.length; j++) {
          const [x, y] = path[j], [u, v] = path[(j + 1) % path.length];
          if ((y > mid) === (v > mid)) continue;
          edges.push([x + (u - x) * (lo - y) / (v - y), x + (u - x) * (hi - y) / (v - y)]);
        }
        edges.sort(([x, y], [u, v]) => x + y - u - v);
        for (let j = 0; j < edges.length; j += 2) {
          const [l, m] = edges[j], [r, n] = edges[j + 1];
          this.loft(mat, [[lo, a - t, a + t, Math.max(.0006, (r - l) * .5), .0002, (l + r) * .5],
            [hi, a - t, a + t, Math.max(.0006, (n - m) * .5), .0002, (n + m) * .5]], 1);
        }
      }
    });
  }
  /** Bend a bar over two control points, tapering as it goes. */
  curve(mat: string, [a, b, c, d]: [V, V, V, V], r: number, end = r, cuts = this.pick(14, 8, 4)) {
    const points = [a];
    for (let j = 1; j <= cuts; j++) {
      const t = j / cuts, f = 1 - t;
      const q = [0, 1, 2].map(i => a[i] * f ** 3 + 3 * b[i] * f * f * t + 3 * c[i] * f * t * t + d[i] * t ** 3) as V;
      points.push(q);
    }
    this.path(mat, points, r, this.pick(8, 6, 4), end);
  }
  /** A hollow ring. The axis is the one that goes through the hole. */
  hoop(mat: string, axis: 'x' | 'y' | 'z', at: V, radius: number, thickness: number, sides = this.pick(26, 15, 9)) {
    const n = this.pick(7, 5, 4);
    this.rotate(at, [0, axis === 'z' ? -Math.PI / 2 : 0, axis === 'y' ? Math.PI / 2 : 0], () =>
      this.lathe(mat, at, Array.from({ length: n }, (_, i): Pair => [Math.sin(tau * i / n) * thickness, radius + Math.cos(tau * i / n) * thickness]), sides));
  }
  bolt(at: V, axis: V, r = .015) {
    if (this.lod === 2) return;
    const n = normal(axis);
    if (this.lod === 0) this.tube('metal_dark', add(at, n, -.002), add(at, n, .25 * r), r * 1.4, r * 1.4, 9);
    this.tube(silver, at, add(at, n, r * .86), r, r, 6);
  }
  /** Rubber strap with a clasp and a rivet at either end. */
  strap(a: V, b: V, r = .018, mat = black) {
    this.tube(mat, a, b, r, r, 6);
    this.tube(silver, add(a, sub(b, a), .19), add(a, sub(b, a), .28), r * 1.28, r * 1.28, 6);
    if (!this.lod) for (const p of [a, b]) this.oval(silver, p, [r, r, r], 6);
  }
  grille(at: V, [w, h]: Pair, slots = 7, mat = silver) {
    this.box(black, at, [w, h, .079], .025);
    if (this.lod === 2) return;
    for (let i = 0; i < slots; i++) {
      const y = at[1] + h * ((i + .5) / slots - .5);
      this.box(mat, [at[0], y, at[2] - .047], [w - .024, h / slots * .29, .022]);
    }
    if (!this.lod) {
      const [x, y, z] = at;
      for (let i = 0; i <= 16; i++) this.box('metal_dark', [x + (i / 16 - .5) * (w - .025), y, z - .042], [.009, h * .966, .006]);
      this.both(s => {
        this.box(mat, [x, y + s * h * .483, z - .044], [w, .014, .042]);
        this.box(mat, [x + s * (w * .5 - .009), y, z - .044], [.018, h, .042]);
      });
    }
  }
  /** A round headlamp facing forward. Measure back from the front of the lens. */
  headlamp(at: V, r: number, depth: number, n = this.pick(18, 10, 6)) {
    const [x, y, z] = at, p = (t: number): V => [x, y, z + depth * t];
    if (this.lod) {
      this.tube(silver, p(1), p(.23), r, r, n);
      this.tube('lamp_head', p(.24), at, r * .808, r * .762, n);
      return;
    }
    // The silver lip turns back into a deep reflector behind the glass.
    this.rotate(at, [0, -Math.PI / 2, 0], () => this.lathe(silver, at, [
      [.08 * depth, .896 * r], [.21 * depth, r], [depth, r], [.96 * depth, .234 * r],
      [.69 * depth, .395 * r], [.29 * depth, .78 * r], [.08 * depth, .829 * r],
    ], n));
    // Face both poles down the optical axis. The rim stays round even with only four rings of glass.
    this.rotate(at, [Math.PI / 2, 0, 0], () => {
      this.oval('lamp_head', [x, y + .592 * depth, z], [.415 * r, .307 * depth, .415 * r], 10, 4);
      this.oval('lamp_glass', [x, y + .12 * depth, z], [.844 * r, .134 * depth, .844 * r], n, 4);
    });
  }
  /** One pair on each end. y and z are the centres of the brackets. */
  lights(front = this.front, tail = this.tail, y = this.floor + .217, x = .735, round = false) {
    this.both(s => {
      const a = s * x;
      this.box(black, [a, y, front], [.342, .199, .09], .027);
      if (round) {
        for (const j of [-.079, .079]) {
          this.headlamp([a + j, y, front - .094], .078, .057);
          if (!this.lod) {
            // Flutes under the glass of a sealed beam, shortening at the edges of the bowl.
            for (let i = -4; i <= 4; i++) {
              const h = Math.sqrt(.062 ** 2 - (.013 * i) ** 2);
              this.box('metal_dark', [a + j + i * .013, y, front - .089], [.0014, 2 * h, .002]);
            }
            this.box(silver, [a + j, y - .019, front - .091], [.117, .004, .002]);
          }
        }
      } else if (!this.lod) {
        this.box(silver, [a, y, front - .051], [.309, .172, .031], .013);
        this.box(black, [a, y, front - .066], [.29, .154, .014], .006);
        for (const j of [-.069, .069]) {
          this.oval(silver, [a + j, y, front - .071], [.068, .061, .02], 12, 5);
          this.oval('lamp_head', [a + j, y, front - .089], [.037, .032, .009], 8, 4);
        }
        this.box('lamp_glass', [a, y, front - .099], [.288, .153, .012], .005);
        for (let i = -5; i <= 5; i++) this.box(silver, [a + .026 * i, y, front - .104], [.0024, .137, .003]);
      } else this.box('lamp_head', [a, y, front - .069], [.276, .144, .029], .012);
      this.box(black, [a, y, tail], [.274, .218, .059], .017);
      this.box('lamp_tail', [a, y - .042, tail + .034], [.231, .079, .032], .011);
      this.box('lamp_brake', [a, y + .041, tail + .034], [.231, .072, .032], .011);
      if (this.lod !== 2) {
        this.box('lamp_indicator', [a + s * .129, y, tail + .039], [.043, .151, .032], .008);
        this.box('lamp_reverse', [a - s * .112, y - .034, tail + .04], [.046, .065, .03], .008);
        if (!this.lod) {
          for (const j of [-1, 1]) this.box(silver, [a, y + .092 * j, tail + .033], [.26, .009, .02]);
          for (let i = -2; i <= 2; i++) {
            this.box('lamp_brake', [a + i * .038, y + .04, tail + .051], [.009, .052, .006]);
            this.box('lamp_tail', [a + i * .031, y - .041, tail + .051], [.009, .058, .006]);
          }
        }
      }
    });
  }
  aerial(pin: V, height = .54, mat = 'accent', key = 'rod') {
    this.spring(key, pin, { force: [-.24, 0, .27], wind: .23, flutter: .085, damping: .16, hz: 3.6, lose: 14 }, () => {
      const top = add(pin, [0, height, 0]);
      this.tube(silver, pin, top, .012, .005, 5); this.oval(mat, top, [.03, .03, .03], this.pick(9, 6, 4));
    });
  }
  flag(key: string, pin: V, [w, h]: Pair, mat = 'accent') {
    this.spring(key, pin, { axis: [0, 1, 0], force: [.5, .16, 0], flutter: .37, hz: 3.3, damping: .32, hang: 12, lose: 19 }, () => {
      this.loft(mat, [[pin[2], pin[1] - h, pin[1], .013, .006, pin[0]],
        [pin[2] + w * .48, pin[1] - .8 * h, pin[1] - .12 * h, .013, .006, pin[0] + .055],
        [pin[2] + w, pin[1] - .52 * h, pin[1] - .48 * h, .009, .002, pin[0]]], 1);
    });
  }
  /** Keep mud flaps inboard of the swept tyres. */
  flap(side: number, pin: V, w = .32, h = .34, mat = black) {
    this.spring('flap' + side, pin, { wind: -.27, force: [0, -.15, -.3], flutter: .16, damping: .32, hz: 4 }, () => {
      this.box(mat, add(pin, [0, -.5 * h, 0]), [w, h, .022], .008);
      if (!this.lod) for (let i = -1; i < 2; i++) this.bolt(add(pin, [i * w * .34, -.023, .011]), [0, 0, 1]);
    });
  }
  /** Rolled edge and end face with a dark bore. */
  pipe(points: V[], radius = .05, mat = silver) {
    const n = this.pick(12, 8, 5), a = points[points.length - 1], d = normal(sub(a, points[points.length - 2]));
    this.path(mat, points, radius, n);
    this.tube('trim', a, add(a, d, .003), radius * .83, radius * .83, n);
  }
  /** Cut the edge of a tuft into three points. Draw many at a distance by reducing its count with pick(). */
  tuft(mat: string, root: V, tip: V, width: number) {
    this.tube(mat, root, tip, width, .004, this.pick(7, 5, 4));
    if (this.lod === 0) for (const s of [-1, 1]) {
      const x = width * s;
      this.tube(mat, add(root, [x * .51, 0, 0]), add(add(tip, sub(root, tip), .18), [x * .65, 0, .014]), width * .62, .003, 5);
    }
  }
  /** Raised rim; n studs share a circle. */
  studs(at: V, radius: number, n: number, size: number, side = -1) {
    if (this.lod === 2) return;
    for (let i = 0; i < n; i++) this.bolt(add(at, [radius * Math.cos(i * tau / n), radius * Math.sin(i * tau / n), 0]), [0, 0, side], size);
  }
}
