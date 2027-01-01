/**
 * Straight Face, built out of flat pieces: walls, masts, start lights, the boards over the lines, and what is left of the airfield round it. src/gfx/strip.ts paints
 * and lights them. Metres right of our lane (x), metres past the start are -z.
 */
import { GATE, LINES, MID, RUN_OFF, TEA, TREE, WALL, WALL_TOP } from '../shared/strip.ts';

/** The masts: first one, metres from one to the next (left and right in turn), how many. They stand behind the stands, and after those behind the wall. */
export const MASTS = { first: -8, every: 34, count: 52, high: 13.4, stands: 172, back: 18.6, near: 11.2 } as const;
/** The hangars: their fronts, how wide and deep, and where the middle of each is. The last one is shut. */
export const HANGARS = { x: 62, half: 16, deep: 32, at: [262, 303, 344] } as const;
/** The old control tower. */
export const TOWER = { x: -33, s: 217 } as const;

type P3 = readonly [number, number, number];
/** what a face is made of, and three numbers more for the shader */
export type Own = readonly [kind: number, a?: number, b?: number, c?: number];
/** wall 0: bare, -1 and 1: beside the lanes, 2: whitewashed */
export const CONCRETE = 0, PAINT = 1, GLASS = 2, FIGURES = 3, WORDS = 4, BARE = 5, STRIPED = 6, CHECKED = 7, SHEET = 8, WINDOW = 9, INSIDE = 10;
/** which lamp a GLASS face is: floodlight, small amber or red one on the wall; from 3 the start lights, seven to a lane; from 20 the winner's; 40 a tube in a hangar */
export const FLOOD = 0, AMBER = 1, RED = 2, START = 3, WINNER = 20, TUBE = 40;
const INK = [PAINT, .016, .018, .021] as const, SIGNAL = [PAINT, .84, .42, .012] as const, STEEL = [BARE] as const, WHITE = [CONCRETE, 2] as const, PANE = [PAINT, .010, .013, .018] as const;

export class Build {
  readonly v: number[] = []; readonly ix: number[] = [];
  private m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; private o: P3 = [0, 0, 0];
  /** What follows is put down there, turned to the left, with its nose so far up, and k times as large. */
  stand(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, k = 1): this {
    const c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch);
    this.m = [c, s * b, s * a, 0, a, -b, -s, c * b, c * a].map(n => n * k); this.o = [x, y, z]; return this;
  }
  private turn(p: P3): P3 { const { m } = this; return [m[0]! * p[0] + m[1]! * p[1] + m[2]! * p[2], m[3]! * p[0] + m[4]! * p[1] + m[5]! * p[2], m[6]! * p[0] + m[7]! * p[1] + m[8]! * p[2]]; }
  /** four corners, anticlockwise for whoever looks at it; `round`: the way each corner faces, where a body is round */
  face(a: P3, b: P3, c: P3, d: P3, own: Own, uv: readonly number[] = [-1, -1, 1, -1, 1, 1, -1, 1], round?: readonly P3[]) {
    const at = this.v.length / 12, p = [a, b, c, d].map(q => this.turn(q)), [e, f, g] = [p[1]!, p[3]!, p[0]!].map(q => q) as [P3, P3, P3];
    const [ux, uy, uz] = [e[0] - g[0], e[1] - g[1], e[2] - g[2]], [wx, wy, wz] = [f[0] - g[0], f[1] - g[1], f[2] - g[2]], flat: P3 = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    p.forEach((q, i) => { const n = round ? this.turn(round[i]!) : flat, l = Math.hypot(...n) || 1; this.v.push(q[0] + this.o[0], q[1] + this.o[1], q[2] + this.o[2], n[0] / l, n[1] / l, n[2] / l, uv[i * 2]!, uv[i * 2 + 1]!, own[0], own[1] ?? 0, own[2] ?? 0, own[3] ?? 0); });
    this.ix.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  /** Painted by metres: along the strip or across it, and up. `but`: sides nobody sees, small letters for the lower end of an axis. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, own: Own, but = 'y') {
    const sides: [string, P3, P3, P3, P3, readonly number[]][] = [
      ['x', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-z0, y0, -z1, y0, -z1, y1, -z0, y1]], ['X', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [-z1, y0, -z0, y0, -z0, y1, -z1, y1]],
      ['z', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, x0, y0, x0, y1, x1, y1]], ['Z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, x1, y0, x1, y1, x0, y1]],
      ['y', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, -z0, x1, -z0, x1, -z1, x0, -z1]], ['Y', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [x0, -z1, x1, -z1, x1, -z0, x0, -z0]]];
    for (const [name, a, b, c, d, uv] of sides) if (!but.includes(name)) this.face(a, b, c, d, own, uv);
  }
  /** a square bar from a to b, 2 r thick, at its end 2 q */
  bar(a: P3, b: P3, r: number, own: Own = STEEL, q = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, l = Math.hypot(...d), up = Math.abs(d[1]) / l > .9 ? [0, 0, 1] as const : [0, 1, 0] as const;
    let x = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]] as const; const k = Math.hypot(...x); x = [x[0] / k, x[1] / k, x[2] / k];
    const y = [(x[1] * d[2] - x[2] * d[1]) / l, (x[2] * d[0] - x[0] * d[2]) / l, (x[0] * d[1] - x[1] * d[0]) / l] as const;
    const at = (p: P3, i: number, w: number): P3 => { const u = i === 0 || i === 3 ? -w : w, v = i < 2 ? -w : w; return [p[0] + x[0] * u + y[0] * v, p[1] + x[1] * u + y[1] * v, p[2] + x[2] * u + y[2] * v]; };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.face(at(a, j, r), at(a, i, r), at(b, i, q), at(b, j, q), own, [1, 0, 0, 0, 0, l, 1, l]); }
  }
  /** eight corners, four below and the four above them in the same order: wings, fins, blades */
  block(c: readonly P3[], own: Own) {
    const mid = [0, 1, 2].map(k => c.reduce((s, p) => s + p[k]!, 0) / 8);
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
      const [a, b, d, e] = f.map(i => c[i]!) as [P3, P3, P3, P3], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
      if (n[0]! * (a[0] - mid[0]!) + n[1]! * (a[1] - mid[1]!) + n[2]! * (a[2] - mid[2]!) > 0) this.face(a, b, d, e, own); else this.face(a, e, d, b, own);
    }
  }
  /** round, along z from front to back: at each ring where it is, how thick, how high its middle. `axle`: a wheel instead, along x, that far back */
  tube(rings: readonly (readonly [z: number, r: number, y?: number])[], own: (ring: number, side: number) => Own, x = 0, n = 12, axle?: number) {
    const at = (k: number, i: number): [P3, P3] => { const [z, r, y = 0] = rings[k]!, a = (i / n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return axle !== undefined ? [[x + z, y + r * s, axle + r * c], [0, s, c]] : [[x + r * c, y + r * s, z], [c, s, 0]]; };
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < n; i++) {
      const [a, na] = at(k, i), [b, nb] = at(k - 1, i), [c, nc] = at(k - 1, i + 1), [d, nd] = at(k, i + 1); if (axle !== undefined) this.face(b, a, d, c, own(k, i), undefined, [nb, na, nd, nc]); else this.face(a, b, c, d, own(k, i), undefined, [na, nb, nc, nd]);
    }
  }
}

/** Seven to a lane: two small white ones, three amber, green, red. */
const TREE_LAMPS: readonly [dx: number, y: number, r: number][] = [[-.075, 3.02, .052], [.075, 3.02, .052], [0, 2.68, .135], [0, 2.34, .135], [0, 2, .135], [0, 1.62, .15], [0, 1.26, .15]];

/** What stands on the boards: a word to a row. A tea bar tells the drivers how far it is, and goes on doing so. */
export const SAYS = ['STRAIGHT FACE', 'NO CORNERS SINCE 1962', 'TEA 1 MILE', 'TEA 3/4 MILE', 'TEA 1/2 MILE', 'TEA', 'THAT WAS THE TEA', 'QUARTER MILE', 'HALF MILE', 'ONE MILE', 'PLANES MENDED. MOSTLY.'];

const mast = (i: number) => { const s = MASTS.first + i * MASTS.every, side = i % 2 ? 1 : -1; return { s, side, x: MID + side * (s < MASTS.stands ? MASTS.back : MASTS.near) }; };

/** An aeroplane from before there were jets, sitting on its tail wheel. `twin`: an engine on each wing instead of one in the nose. */
function plane(b: Build, x: number, s: number, yaw: number, k: number, twin: boolean, skin: Own, stripe: Own) {
  b.stand(x, 1.7 * k, -s, yaw, .185, k); const plain = () => skin, wide = twin ? 10 : 7.4;
  b.tube(twin ? [[-6.7, .04, .1], [-6.4, .42, .06], [-5.5, .82, 0], [-4.3, 1.08, .08], [-1.5, 1.15, .1], [1.8, 1.08, .1], [4.4, .7, .32], [6.5, .33, .58], [7.4, .06, .66]] : [[-5.9, .62], [-5.7, .8], [-4.6, .86], [-3.2, .94, .1], [-1.4, 1.02, .2], [1.2, .86, .22], [4.2, .5, .36], [6.4, .24, .5], [7, .05, .55]],
    (ring, side) => side > 0 && side < 5 && ring === (twin ? 3 : 4) ? PANE : side === 11 || side === 6 ? stripe : skin);
  if (twin) for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -2.9 + i * .92, q = 1.13 * e, c: P3[] = [[q, .28, z - .17 * e], [q, .28, z + .17 * e], [q * .94, .68, z + .17 * e], [q * .94, .68, z - .17 * e]]; b.face(c[1]!, c[0]!, c[3]!, c[2]!, PANE); }
  for (const e of [-1, 1]) {
    const lift = twin ? .75 : .5, wing = (r: number, z0: number, z1: number, y: number, t: number): P3[] => [[e * r, y - t, z0], [e * r, y - t, z1], [e * r, y + t, z1], [e * r, y + t, z0]];
    const a = wing(.7, -2.1, 1.5, -.5, .17), c = wing(wide, -.7, .7, -.5 + lift, .05); b.block([...a, ...c], skin);
    const f = wing(.12, 5.4, 6.9, .72, .07), g = wing(3.3, 6.1, 6.9, .8, .03); b.block([...f, ...g], skin);
    const m = twin ? 2.9 : 1.7, y = twin ? -.35 : -.45; b.bar([e * m, y, -1.7], [e * m, -1.62, -2.1], .09); b.tube([[-.15, .05, -1.68], [-.15, .44, -1.68], [.15, .44, -1.68], [.15, .05, -1.68]], () => INK, e * m, 12, -2.1);
    if (twin) b.tube([[-3.75, .5, y], [-3.55, .62, y], [-2.4, .66, y], [-.6, .5, y], [1.1, .12, y]], plain, e * m);
  }
  b.block([[-.06, .6, 5], [.06, .6, 5], [.06, .6, 7.2], [-.06, .6, 7.2], [-.03, 3.1, 6.7], [.03, 3.1, 6.7], [.03, 3.1, 7.6], [-.03, 3.1, 7.6]], stripe); b.bar([0, .3, 6.3], [0, -.42, 6.5], .07, INK);
  for (const m of twin ? [-2.9, 2.9] : [0]) { // airscrews, as they stopped
    const z = twin ? -3.76 : -5.92, y = twin ? -.35 : 0, r = twin ? 1.45 : 1.75; b.tube([[z - .02, .02, y], [z, twin ? .5 : .62, y]], () => INK, m); b.tube([[z - .42, .02, y], [z - .24, .13, y], [z, .19, y]], () => stripe, m);
    for (let i = 0; i < 3; i++) { const a = i * 2.0944 + m * .3 + .5, c = Math.cos(a), q = Math.sin(a), p = (u: number, w: number, d: number): P3 => [m + c * u - q * w, y + q * u + c * w, z - .14 + d]; b.block([p(.1, -.08, -.05), p(.1, .08, .03), p(.1, .09, .05), p(.1, -.07, -.03), p(r, -.1, -.01), p(r, .1, .01), p(r, .1, .03), p(r, -.1, .01)], INK); }
  }
  b.stand();
}

function hangar(b: Build, at: number, open: boolean, coat: Own) {
  const { x, half, deep } = HANGARS, z = -at, us = [-16, -15.4, -14, -11.7, -9, -6, -3, 0, 3, 6, 9, 11.7, 14, 15.4, 16], arch = (u: number) => 3.6 + 6.4 * Math.sqrt(Math.max(0, 1 - (u / half) ** 2)), door = 6.1, back = x + deep;
  for (let i = 1; i < us.length; i++) {
    const [u, w] = [us[i - 1]!, us[i]!], [yu, yw] = [arch(u), arch(w)], n = (q: number): P3 => [0, Math.sqrt(Math.max(0, 1 - (q / half) ** 2)) + .02, q / half * .5];
    // the ribs of the iron run over the roof from one side to the other
    b.face([x - .5, yw, z + w], [back, yw, z + w], [back, yu, z + u], [x - .5, yu, z + u], coat, [x, w * 1.2, back, w * 1.2, back, u * 1.2, x, u * 1.2], [n(w), n(w), n(u), n(u)]);
    const low = Math.abs(u + w) / 2 < 9 ? door : 0; b.face([x, low, z + u], [x, low, z + w], [x, yw, z + w], [x, yu, z + u], coat, [u, low, w, low, w, yw, u, yu]);
  }
  for (const e of [-1, 1]) {
    const w = z + e * half; if (e > 0) b.face([x, 0, w], [back, 0, w], [back, 3.6, w], [x, 3.6, w], coat, [x, 0, back, 0, back, 3.6, x, 3.6]); else b.face([back, 0, w], [x, 0, w], [x, 3.6, w], [back, 3.6, w], coat, [back, 0, x, 0, x, 3.6, back, 3.6]);
    const [a, c] = open ? [8.6, 15.4] : [.05, 9.1], leaf = [SHEET, .20, .235, .19] as const; b.box(x - .34, .08, z + (e > 0 ? a : -c), x - .2, door + .25, z + (e > 0 ? c : -a), leaf, 'yX'); for (const u of [a, (a + c) / 2, c]) b.box(x - .38, .08, z + e * u - .09, x - .33, door + .25, z + e * u + .09, INK, 'yX');
    // The brace follows the leaf as it slides open. Its glazing faces the track.
    const lo = z + (e > 0 ? a : -c), hi = z + (e > 0 ? c : -a), centre = (lo + hi) * .5;
    for (const h of [.18, 3.74, 4.00, 5.08, 5.94]) b.box(x - .395, h, lo, x - .33, h + .095, hi, INK, 'X');
    for (const t of [lo, centre]) {
      const u = t + .16, v = t + (hi - lo) / 2 - .16;
      b.bar([x - .386, .29, u], [x - .386, 3.72, v], .054, STEEL);
      b.face([x - .36, 4.09, u], [x - .36, 4.09, v], [x - .36, 5.08, v], [x - .36, 5.08, u],
        [WINDOW, open ? .55 : 0], [0, 0, 4.4, 0, 4.4, .85, 0, .85]);
    }
    b.box(x - .48, .1, z + a * e - .14, x - .36, 1.56, z + a * e + .14, [STRIPED], 'yX');
  }
  b.box(x - .42, door + .2, z - 15.6, x - .16, door + .52, z + 15.6, INK, 'X');
  if (!open) return;
  // the hall follows the roof, or its corners would stand out at the top
  const far = x + 17, side = 15.2, low = 5.2, knee = 11.8, top = 7.7; b.face([far, 0, z - side], [far, 0, z + side], [far, low, z + side], [far, low, z - side], [INSIDE, 1], [0, 0, 30, 0, 30, low, 0, low]); b.face([far, low, z - side], [far, low, z + side], [far, top, z + knee], [far, top, z - knee], [INSIDE, 1], [0, low, 30, low, 27, top, 3, top]);
  b.face([x, .03, z + side], [far, .03, z + side], [far, .03, z - side], [x, .03, z - side], [INSIDE, .42], [0, 0, 17, 0, 17, 0, 0, 0]);
  b.face([far, 0, z + side], [x, 0, z + side], [x, low, z + side], [far, low, z + side], [INSIDE, .8], [0, 0, 17, 0, 17, low, 0, low]); b.face([x, 0, z - side], [far, 0, z - side], [far, low, z - side], [x, low, z - side], [INSIDE, .8], [0, 0, 17, 0, 17, low, 0, low]);
  for (const [a, ya, c, yc] of [[-side, low, -knee, top], [-knee, top, knee, top], [knee, top, side, low]] as const) b.face([x, ya, z + a], [far, ya, z + a], [far, yc, z + c], [x, yc, z + c], [INSIDE, .12], [0, top, 17, top, 17, top, 0, top]);
  for (const u of [3.5, 8, 12.5]) for (const w of [-9, -3, 3, 9]) b.box(x + u - .09, 7.5, z + w - .9, x + u + .09, 7.6, z + w + .9, [GLASS, TUBE], 'Y');
}

function tower(b: Build) {
  const { x, s } = TOWER, z = -s, floor = 3.5, roof = 6.9;
  b.box(x - 4.5, 0, z - 7, x + 4.5, roof, z + 7, WHITE, 'yY'); b.box(x - 4.9, roof, z - 7.4, x + 4.9, roof + .32, z + 7.4, [CONCRETE, 0], ''); b.box(x + 4.5, floor - .2, z - 7.9, x + 6.1, floor, z + 7.9, [CONCRETE, 0], 'x');
  const rail = (a: P3, c: P3, n: number) => { for (const h of [.55, 1.05]) b.bar([a[0], a[1] + h, a[2]], [c[0], c[1] + h, c[2]], .025); for (let i = 0; i <= n; i++) { const k = i / n, p: P3 = [a[0] + (c[0] - a[0]) * k, a[1], a[2] + (c[2] - a[2]) * k]; b.bar(p, [p[0], p[1] + 1.05, p[2]], .025); } };
  rail([x + 6, floor, z - 7.8], [x + 6, floor, z + 7.8], 10); rail([x + 4.8, roof + .3, z - 7.3], [x + 4.8, roof + .3, z + 7.3], 9); rail([x - 4.8, roof + .3, z + 7.3], [x + 4.8, roof + .3, z + 7.3], 6);
  const lit = [.5, .9, .15, .8, .7, .1, .9, .4, .1, .8, .6, .2];
  for (let i = 0; i < 4; i++) for (const [k, y] of [.95, floor + .75].entries()) { const u = z - 5.1 + i * 3.4, q = x + 4.52; b.face([q, y, u + 1.1], [q, y, u - 1.1], [q, y + 1.7, u - 1.1], [q, y + 1.7, u + 1.1], [WINDOW, lit[i * 2 + k]!], [0, 0, 2.2, 0, 2.2, 1.7, 0, 1.7]); }
  for (let i = 0; i < 2; i++) for (const [k, y] of [.95, floor + .75].entries()) { const u = x - 2.2 + i * 4.2, q = z + 7.02; b.face([u - 1.1, y, q], [u + 1.1, y, q], [u + 1.1, y + 1.7, q], [u - 1.1, y + 1.7, q], [WINDOW, lit[8 + i * 2 + k]!], [0, 0, 2.2, 0, 2.2, 1.7, 0, 1.7]); }
  // The casements stand proud of the paint. Each sill drains past its own dark reveal.
  const green = [PAINT, .037, .123, .109] as const, trim = [PAINT, .54, .49, .39] as const;
  for (const y of [.95, floor + .75]) {
    for (const u of [-5.1, -1.7, 1.7, 5.1]) {
      b.box(x + 4.49, y - .14, z + u - 1.25, x + 4.76, y, z + u + 1.25, trim, 'x');
      b.box(x + 4.49, y + 1.7, z + u - 1.24, x + 4.67, y + 1.81, z + u + 1.24, green, 'x');
      for (const e of [-1, 1]) b.box(x + 4.49, y, z + u + 1.14 * e - .055, x + 4.61, y + 1.7, z + u + 1.14 * e + .055, green, 'xyY');
    }
    for (const u of [-2.2, 2]) {
      b.box(x + u - 1.25, y - .14, z + 6.99, x + u + 1.25, y, z + 7.26, trim, 'z');
      b.box(x + u - 1.24, y + 1.7, z + 6.99, x + u + 1.24, y + 1.81, z + 7.16, green, 'z');
      for (const e of [-1, 1]) b.box(x + u + 1.14 * e - .055, y, z + 6.99, x + u + 1.14 * e + .055, y + 1.7, z + 7.11, green, 'zyY');
    }
  }
  for (const y of [.04, floor - .46, roof - .29]) b.box(x - 4.55, y, z - 7.05, x + 4.55, y + .24, z + 7.05, green, 'y');
  for (const e of [-1, 1]) {
    b.bar([x + 4.26, 0, z + 7.20 * e], [x + 4.26, roof, z + 7.20 * e], .074, STEEL);
    for (const y of [.68, 3.21, 6.39]) b.box(x + 4.15, y, z + 7.12 * e - .18, x + 4.37, y + .1, z + 7.12 * e + .18, green);
    // Short steel braces under the cantilever.
    for (const t of [1.7, 5.1]) b.bar([x + 4.5, floor - 1.32, z + t * e], [x + 5.91, floor - .22, z + t * e], .07, green);
  }
  b.box(x - .79, .02, z + 7, x + .59, 2.59, z + 7.09, INK, 'zy');
  b.box(x - .69, .02, z + 7.08, x + .49, 2.46, z + 7.13, green, 'zy');
  b.box(x - .93, 2.55, z + 7, x + .73, 2.68, z + 7.55, trim, 'z');
  b.box(x + .21, 1.06, z + 7.13, x + .42, 1.12, z + 7.24, STEEL, 'z');
  b.box(x - .56, 1.45, z + 7.13, x + .36, 2.35, z + 7.14, [WINDOW, .25], 'zxyXY');
  // the glass room on top leans out, so that nothing is mirrored in it
  const y0 = roof + .32, y1 = y0 + .8, y2 = y1 + 1.8, w = 3, l = 3.4, o = .42; b.box(x - w, y0, z - l, x + w, y1, z + l, WHITE, 'yY');
  const low: P3[] = [[x - w, y1, z + l], [x + w, y1, z + l], [x + w, y1, z - l], [x - w, y1, z - l]], up: P3[] = [[x - w - o, y2, z + l + o], [x + w + o, y2, z + l + o], [x + w + o, y2, z - l - o], [x - w - o, y2, z - l - o]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, m = i % 2 ? 2 * l : 2 * w; b.face(low[i]!, low[j]!, up[j]!, up[i]!, [WINDOW, 1.5], [0, 0, m, 0, m, 1.8, 0, 1.8]); b.bar(low[i]!, up[i]!, .07, [PAINT, .5, .49, .45]); }
  b.box(x - w - .8, y2, z - l - .8, x + w + .8, y2 + .26, z + l + .8, WHITE, ''); b.bar([x - 1.6, y2 + .2, z + 1], [x - 1.6, y2 + 5.4, z + 1], .06, STEEL, .03); b.box(x - 1.7, y2 + 5.4, z + .9, x - 1.5, y2 + 5.62, z + 1.1, [GLASS, RED], ''); for (const h of [2.2, 3.6]) b.bar([x - 2.5, y2 + h, z + 1], [x - .7, y2 + h, z + 1], .025);
}

/** A hut on wheels with its flap up. Every sign on the strip points to it, and everybody goes past it as fast as they can. */
function teabar(b: Build) {
  const { x, s } = TEA, z = -s, green = [PAINT, .022, .13, .10] as const, cream = [PAINT, .64, .60, .48] as const, w = 2.4, low = 1.15, top = 2.55, back = x - 1.9;
  b.box(x - 2.5, .42, z - 3.7, x, low, z + 3.7, green, ''); b.box(x - 2.5, low, z - 3.7, x - 2.42, 2.95, z + 3.7, cream, ''); for (const [a, c] of [[-3.7, -w], [w, 3.7]] as const) b.box(x - 2.5, low, z + a, x, 2.95, z + c, cream, 'yY');
  b.box(x - .1, top, z - w, x, 2.95, z + w, cream, 'yY'); b.box(x - 2.66, 2.95, z - 3.85, x + .14, 3.07, z + 3.85, green, '');
  b.face([back, low, z + w], [back, low, z - w], [back, 2.9, z - w], [back, 2.9, z + w], [INSIDE, 1.1], [0, 0, 11, 0, 11, 3.6, 0, 3.6]);
  b.face([x, low, z + w], [back, low, z + w], [back, 2.9, z + w], [x, 2.9, z + w], [INSIDE, .8], [0, 0, 4, 0, 4, 3.6, 0, 3.6]); b.face([back, low, z - w], [x, low, z - w], [x, 2.9, z - w], [back, 2.9, z - w], [INSIDE, .8], [0, 0, 4, 0, 4, 3.6, 0, 3.6]);
  b.box(x - .3, low - .04, z - w - .1, x + .36, low + .03, z + w + .1, cream, ''); b.box(x - .22, low + .03, z - 1.95, x + .1, low + .56, z - 1.63, STEEL, 'y'); b.box(x - .1, low + .56, z - 1.83, x - .02, low + .64, z - 1.75, INK, 'y'); // the urn
  for (let i = 0; i < 7; i++) { const u = z - 1.2 + i * .2, v = x + .06 + (i % 3) * .08; b.box(v, low + .03, u, v + .075, low + .12, u + .075, [PAINT, .74, .73, .70], 'y'); }
  for (let i = 0; i < 9; i++) { const u = z - w - .1 + i * .555, c = u + .555, y = (p: number, q: number): P3[] => [[x, p, u], [x + 1.7, q, u], [x + 1.7, q, c], [x, p, c]]; b.block([...y(2.58, 2.86), ...y(2.62, 2.90)], i % 2 ? cream : [PAINT, .50, .03, .02]); }
  for (const e of [-1, 1]) b.bar([x + .3, low, z + e * (w + .02)], [x + 1.6, 2.86, z + e * (w + .02)], .02);
  for (const e of [-.95, .1]) b.tube([[-.1, .04, .36], [-.1, .36, .36], [.1, .36, .36], [.1, .04, .36]], () => INK, x - .02, 14, z + e); b.bar([x - 1.25, .56, z + 3.7], [x - 1.25, .44, z + 5.3], .05); b.bar([x - 1.25, 0, z + 5.2], [x - 1.25, .44, z + 5.2], .035);
}

/** All of it. `wide`: how wide each word of SAYS is, in heights of its row. */
export function build(b: Build, wide: readonly number[]) {
  const last = LINES[2]! + RUN_OFF;
  /** a word on a face that looks back at the start; x is its middle, h the height of its row */
  const word = (row: number, x: number, y: number, z: number, h: number, colour: number) => { const w = wide[row]! * h / 2; b.face([x - w, y - h / 2, z], [x + w, y - h / 2, z], [x + w, y + h / 2, z], [x - w, y + h / 2, z], [WORDS, colour], [0, row + 1, wide[row]!, row + 1, wide[row]!, row, 0, row]); };
  /** and on one that looks across the lanes, from s on; side -1: it is on the left */
  const across = (row: number, side: number, x: number, y: number, s: number, h: number, colour: number) => { const w = wide[row]! * h, a = side < 0 ? s : s + w, c = side < 0 ? s + w : s; b.face([x, y, -a], [x, y, -c], [x, y + h, -c], [x, y + h, -a], [WORDS, colour], [0, row + 1, wide[row]!, row + 1, wide[row]!, row, 0, row]); };
  for (const side of [-1, 1]) {
    const x = MID + side * WALL, out = x + side * .28, [x0, x1] = side < 0 ? [out, x] : [x, out];
    for (let s = GATE; s < last; s += 60) b.box(x0, 0, -Math.min(last, s + 60), x1, WALL_TOP, -s, [CONCRETE, side], s === GATE ? 'yz' : 'yzZ');
    for (let s = GATE + 6; s < last; s += 20) b.box(x + side * .14 - .07, WALL_TOP, -s - .07, x + side * .14 + .07, WALL_TOP + .11, -s + .07, [GLASS, s < LINES[2]! ? AMBER : RED], side < 0 ? 'yzx' : 'yzX');
    for (const [row, s] of [[0, 26], [1, 88], [0, 640], [1, 1240]] as const) across(row, side, x - side * .012, .06, s, .8, 0);
  }
  for (let i = 0; i < MASTS.count; i++) {
    const { s, side, x } = mast(i), top = MASTS.high, z = -s, far = Math.abs(x - MID), l = Math.hypot(far, top), n = [-side * far / l, -top / l] as const, u = [-side * top / l, far / l] as const; // n: where the lamps look, u: up on their frame
    b.box(x - .3, 0, z - .3, x + .3, .35, z + .3, [CONCRETE, 0]); b.bar([x, .3, z], [x, top + .2, z], .13, STEEL, .07);
    const at = (a: number, c: number, out: number): P3 => [x - side * .35 + u[0] * c + n[0] * out, top + u[1] * c + n[1] * out, z + a * side];
    b.face(at(-1.2, -.62, .12), at(1.2, -.62, .12), at(1.2, .62, .12), at(-1.2, .62, .12), [GLASS, FLOOD], [0, 0, 3, 0, 3, 2, 0, 2]);
    for (const c of [-.62, 0, .62]) b.bar(at(-1.25, c, .04), at(1.25, c, .04), .05, INK); b.bar(at(-1.2, -.62, .04), at(-1.2, .62, .04), .05, INK); b.bar(at(1.2, -.62, .04), at(1.2, .62, .04), .05, INK);
  }
  { // the start lights
    const z = -TREE, f = z + .075; b.box(MID - .42, 0, z - .3, MID + .42, .26, z + .3, [STRIPED]); b.box(MID - .075, .26, z - .075, MID + .075, 1.02, z + .075, [STRIPED], 'yY');
    b.box(MID - .47, 1.02, z - .07, MID + .47, 3.2, f, INK, ''); for (const [x, y, u, v] of [[-.47, 3.16, .47, 3.2], [-.47, 1.02, .47, 1.06], [-.47, 1.06, -.43, 3.16], [.43, 1.06, .47, 3.16], [-.012, 1.06, .012, 3.16]] as const) b.box(MID + x, y, f, MID + u, v, f + .02, SIGNAL, 'z');
    for (const lane of [0, 1]) TREE_LAMPS.forEach(([dx, y, r], i) => {
      const x = MID + (lane ? .235 : -.235) + dx; b.face([x - r, y - r, f + .004], [x + r, y - r, f + .004], [x + r, y + r, f + .004], [x - r, y + r, f + .004], [GLASS, START + lane * 7 + i]);
      if (i > 1) { b.box(x - r * .8, y + r * .92, f, x + r * .8, y + r, f + .15, INK, 'z'); for (const e of [-1, 1]) b.box(x + e * r * .92 - .008, y + .02, f, x + e * r * .92 + .008, y + r * .95, f + .11, INK, 'z'); }
    });
  }
  LINES.forEach((line, i) => { // a gantry over each of the three lines, with a board for each lane
    const z = -line - 5, x0 = MID - 9.5, x1 = MID + 9.5, low = 7.3, high = 9.9;
    for (const x of [x0, x1]) { b.box(x - .55, 0, z - .75, x + .55, .5, z + .75, [CONCRETE, 0]); for (const e of [-.4, .4]) b.bar([x, .4, z + e], [x, high, z + e], .075); for (let k = 0; k < 9; k++) b.bar([x, .6 + k, z + (k % 2 ? .4 : -.4)], [x, 1.6 + k, z + (k % 2 ? -.4 : .4)], .035); }
    for (const y of [low, high]) for (const e of [-.4, .4]) b.bar([x0, y, z + e], [x1, y, z + e], .07);
    for (let k = 0; k < 10; k++) { const a = x0 + k * 1.9, c = a + 1.9; for (const e of [-.4, .4]) b.bar([a, k % 2 ? high : low, z + e], [c, k % 2 ? low : high, z + e], .035); b.bar([a, low, z - .4], [c, low, z + .4], .03); }
    for (const [a, c, d] of [[x0, x1, .5], [x1, x0, .48]] as const) b.face([a, low - .42, z + d], [c, low - .42, z + d], [c, low + .06, z + d], [a, low + .06, z + d], [CHECKED], [0, 0, 80, 0, 80, 2, 0, 2]);
    for (const lane of [0, 1]) {
      const x = lane * 2 * MID, f = z + .62; b.box(x - 2.75, low + .12, z + .42, x + 2.75, high + .1, f, INK, '');
      b.face([x - 2.65, low + .22, f + .01], [x + 2.65, low + .22, f + .01], [x + 2.65, high, f + .01], [x - 2.65, high, f + .01], [FIGURES, lane, i], [0, 0, 5.3, 0, 5.3, high - low - .22, 0, high - low - .22]);
      for (let k = 0; k < 10; k++) { const u = x - 2.61 + k * .58; b.face([u - .1, high + .14, f], [u + .1, high + .14, f], [u + .1, high + .34, f], [u - .1, high + .34, f], [GLASS, WINNER + lane, i]); } b.box(x - 2.75, high + .1, f - .12, x + 2.75, high + .38, f - .01, INK, '');
    }
    const w = wide[7 + i]! * .4 + .35; b.box(MID - w, high + .42, z + .3, MID + w, high + 1.42, z + .4, SIGNAL, ''); word(7 + i, MID, high + .92, z + .41, .8, 0);
  });
  /** a board on two posts beside the wall */
  const board = (row: number, s: number, h = .62) => { const w = wide[row]! * h + .3, x = MID - (WALL + .5 + w / 2), y = 1.75; for (const e of [-.36, .36]) b.bar([x + e * w, 0, -s], [x + e * w, y + .5, -s], .045); b.box(x - w / 2, y - .5, -s + .05, x + w / 2, y + .5, -s + .1, [PAINT, .012, .085, .075], ''); word(row, x, y, -s + .112, h, 1); };
  board(2, 6.5, .5); board(3, LINES[0]! + 34); board(4, LINES[1]! + 34); board(5, LINES[2]! + 34, .8); board(6, LINES[2]! + 130);

  { // the tea, at last: a board on its roof and one over the grass, both with lamps all round them
    const { x, s } = TEA, z = -s, dark = [PAINT, .012, .085, .075] as const, h = 1.15, w = wide[5]! * h / 2 + .3; teabar(b);
    b.box(x - .5, 3.07, z - w, x - .4, 3.07 + h + .3, z + w, dark, 'y'); across(5, -1, x - .385, 3.22, s - w + .3, h, 1);
    const y = 5.4, u = wide[5]! * .8 + .34, X = x + 1.2, Z = z + 9; for (const e of [-1, 1]) b.bar([X + e * u * .8, 0, Z], [X + e * u * .8, y + 1, Z], .07, STEEL); b.box(X - u, y - 1, Z + .08, X + u, y + 1, Z + .18, dark, ''); word(5, X, y, Z + .195, 1.6, 1);
    const bulb = (p: P3) => b.box(p[0] - .05, p[1] - .05, p[2] - .05, p[0] + .05, p[1] + .05, p[2] + .05, [GLASS, AMBER], 'y');
    for (let i = 0; i <= 8; i++) { const k = i / 4 - 1; for (const e of [-1, 1]) { bulb([X + k * u, y + e, Z + .2]); bulb([x - .37, 3.22 + h / 2 + e * (h / 2 + .15), z + k * w]); } } for (let i = 1; i < 5; i++) for (const e of [-1, 1]) bulb([X + e * u, y - 1 + i * .4, Z + .2]);
  }

  // ---- the airfield. Nobody has flown from here for years.
  tower(b); HANGARS.at.forEach((s, i) => hangar(b, s, i < 2, i === 1 ? [SHEET, .115, .15, .13] : [SHEET, .19, .20, .175]));
  across(10, 1, HANGARS.x - .02, 7, HANGARS.at[0] - wide[10]! * .55, 1.1, 1); across(0, 1, HANGARS.x - .02, 6.9, HANGARS.at[1] - wide[0]! * .7, 1.4, 1);
  const metal = [BARE] as const; plane(b, 46, 284, .95, 1, true, metal, [PAINT, .52, .03, .02]); plane(b, 38.5, 238, 1.25, .74, false, [PAINT, .80, .47, .02], INK); plane(b, 72, 303, 1.571, .8, false, [PAINT, .62, .62, .58], [PAINT, .02, .10, .32]); plane(b, 44, 356, .7, .9, true, [PAINT, .62, .61, .57], [PAINT, .02, .12, .30]);
  { // a windsock, for want of wind
    const x = -21.5, z = -186; b.bar([x, 0, z], [x, 6.2, z], .06, [PAINT, .62, .61, .57]); let p: P3 = [x + .1, 6, z], r = .42;
    for (let i = 0; i < 5; i++) { const q: P3 = [p[0] + .62 - i * .05, p[1] - .16 - i * .13, p[2] + .25]; b.bar(p, q, r, i % 2 ? [PAINT, .66, .65, .60] : [PAINT, .82, .16, .02], r *= .84); p = q; }
  }
}
