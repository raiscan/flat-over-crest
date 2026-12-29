/** The two fronts and the back meet at a pair of oval armholes. Each sleeve starts with that exact row,
 * comes out over the shoulder and keeps the same grain all the way round the elbow to the cuff. */
import type { Vec3 as V } from '../../contracts.ts';
import { THIGH, UPPER } from '../shed/crew.ts';
import { Cut, Panel, Piece, hill, samples, stitch, tau, unit, type Stitch } from './cut.ts';

const { sin, cos, abs, PI, max, min } = Math;
const start = .321, top = .518;
const sides = [-1, 1];
type Section = [number, number, number, number, number?]; // height or distance, breadth, depth, aft, ease
function section(rows: Section[], h: number) {
  let i = 1; while (i + 1 < rows.length && h > rows[i][0]) i++;
  const a = rows[i - 1], b = rows[i], t = unit((h - a[0]) / (b[0] - a[0]));
  return [a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2]), a[3] + t * (b[3] - a[3]), (a[4] ?? 0) * (1 - t) + t * (b[4] ?? 0)];
}
const trunk: Section[] = [
  [.012, .182, .131, .008], [.039, .193, .139, .006], [.09, .188, .137, .009], [.139, .168, .123, .005],
  [.172, .159, .117, .004], [.191, .161, .116, .005], [.218, .171, .122, .005], [.268, .171, .122, .005],
  [start, .179, .125, .003], [.354, .187, .136, -.001], [.398, .194, .138, -.003], [.437, .197, .13, -.001],
  [.478, .193, .107, .003], [top, .17, .081, .004], [.537, .1, .078, -.001], [.565, .071, .073, -.01],
];
/** A ridge and its shadow. The crease runs out to nothing instead of going round the body. */
function crease(x: number) { return hill(x) - .75 * hill((x + 1.05) * 1.46); }
function coat(a: number, h: number, raise = 0): Stitch {
  const [wide, deep, aft] = section(trunk, h), x = sin(a), z = -cos(a), side = abs(x), back = max(0, z);
  const hang = unit((.155 - h) * 9), neck = unit((h - .423) * 10), waist = hill((h - .246) * 12);
  const blade = hill((side - .57) * 4) * hill((h - .394 + .028 * side) * 14);
  const spine = hill((x - .032 * sin(18 * h)) * 7);
  const fold = .011 * waist * crease((h - .209 - .039 * x * x + .014 * sin(a * 4)) * 82)
    + .009 * crease((h - .121 + .02 * sin(3 * a) - .02 * side) * 75) * (.5 + .5 * side)
    + .009 * side * crease((h - .261 - .106 * side + .014 * sin(5 * a + 1)) * 62)
    + back * .008 * crease((h - .328 + .09 * x - .02 * sin(a * 3)) * 53) * hill((x - .45) * 2.4)
    + back * .006 * crease((h - .265 - .122 * x - .018 * sin(a * 6)) * 66) * hill((x + .45) * 2.4)
    + .004 * sin(a * 11 + sin(32 * h + 3 * a)) * (hang + .79 * waist);
  const d = raise + fold + .023 * hang * back, round = 1 + .117 * x * x, y = h - neck * (.018 * side ** 3 + .011 * (1 - back)) - hang * (.006 * sin(4 * a + .3) + .019 * z);
  const P: V = [x * (wide + d + .011 * z * z), y, aft + z * (deep * round + d) + back * (.017 * blade - .012 * spine * (1 - hang) + .01 * neck)];
  const shade = .97 - .17 * hill((h - .167) * 32) - .12 * spine * back - .2 * neck + 10 * fold;
  return stitch(P, a / tau, h, 0, 0, 0, shade, .47 * blade + .27 * side, unit(.45 + 39 * fold), hang);
}
const hole = (a: number) => PI / 2 - .853 * cos(a);
const height = (a: number) => start + (top - start) * (.5 + .5 * sin(a));

function jacket(k: Cut) {
  const n = k.pick(40, 24, 12), m = k.pick(20, 12, 8);
  // Split at the sides. Front, back and sleeves each have their own straight threads.
  for (const at of [0, PI]) {
    const across = samples(n / 2, -1, 1);
    const rows = k.level === 2 ? [.022, .155, start] : k.level === 1 ? [.021, .045, .10, .14, .17, .204, .224, .255, start] :
      [.022, .028, .037, .057, .084, .105, .119, .132, .144, .167, .189, .198, .208, .219, .23, .244, .26, .276, .29, start];
    const along = [...rows.slice(0, -1), ...samples(m / 2, -PI / 2, PI / 2).map(height), .537, .565];
    k.sew(Piece.Coat, Panel.Back, across, along, (u, h) => {
      const edge = h > start && h < top ? hole(Math.asin((h - start) * 2 / (top - start) - 1)) : PI / 2;
      return coat(at + edge * u, h);
    }, true, false);
  }
  const around = samples(n, -PI, PI);
  const band = (panel: Panel, rows: [number, number][]) => k.sew(Piece.Coat, panel, around, rows.map((_, i) => i), (a, i) => {
    const [h, lift] = rows[i], p = coat(a, h, lift);
    p.shade = i && i < rows.length - 1 ? 1 : .54; p.wear = i === 1 || i === rows.length - 2 ? .92 : .09;
    return p;
  }, true);
  const neck: Section[] = [[.476, .091, .088, -.013], [.49, .1, .097, -.014], [.533, .09, .089, -.014], [.567, .076, .081, -.02], [.611, .073, .074, -.029]];
  k.sew(Piece.Coat, Panel.Neck, samples(m, -PI, PI), neck.map(row => row[0]), (a, h) => {
    const [w, d, z] = section(neck, h);
    return stitch([w * sin(a), h, z - d * cos(a)], a * w, h, 0, 0, 0, .65);
  }, true);
  if (k.level === 2) return;
  band(Panel.Belt, k.level ? [[.142, .007], [.184, .008]] : [[.14, -.003], [.142, .008], [.146, .01], [.178, .011], [.183, .008], [.185, -.002]]);
  band(Panel.Edge, [[.02, -.011], [.022, .003], [.031, .004], [.034, -.001]]);
}

function sleeve(k: Cut, s: number) {
  const n = k.pick(20, 12, 8), arm = s < 0 ? 1 : 6, low = arm + 1;
  const arc = samples(n, -PI / 2, 1.5 * PI);
  const opening = (a: number, t: number) => {
    const front = cos(a), outer = sin(a), h = height(a), seam = coat(s * hole(a), h), P = seam.p;
    const wide = .068 + .008 * (1 - outer * outer);
    const x = s * (.188 + wide * outer), y = .347 + .042 * outer, z = -.006 - .066 * front;
    const w = sin(t * PI), raised = outer * w;
    P[0] += t * (x - P[0]) + .003 * s * raised;
    P[1] += t * (y - P[1]) + max(0, outer) * (.073 * (t - t*t*t) - .014 * t*t*t);
    P[2] += t * (z - P[2]) - .004 * front * w;
    const shade = .947 + .26 * min(0, outer) - .115 * hill((t - .16) * 14);
    return stitch(P, a / tau, .074 - .082 * outer - (1 - t) * .108, 0, arm, t * t * .94, shade, .46 + .4 * outer, .44);
  };
  const rows: Section[] = [
    [.102, .08, .083, -.006], [.136, .077, .079, -.005], [.168, .076, .079, -.006], [.213, .069, .07, -.003],
    [.262, .065, .062, .003], [.288, .062, .06, .007], [UPPER, .061, .063, .011], [.337, .062, .061, .008],
    [.364, .064, .063, .002], [.406, .065, .066, -.003], [.458, .061, .059, -.002], [.515, .054, .053, 0],
    [.543, .052, .051, 0], [.563, .053, .054, 0], [.577, .048, .048, 0], [.594, .036, .038, 0],
  ];
  const armhole = k.level === 2 ? [-1, -.01] : k.level === 1 ? [-1, -.58, -.28, -.01] : [-1, -.86, -.68, -.5, -.35, -.22, -.12, -.01];
  const upper = k.level === 2 ? [.18, .285, UPPER, .369] : k.level === 1 ? [.151, .202, .246, .271, .291, UPPER, .341, .369] :
    [.127, .146, .166, .186, .203, .218, .231, .241, .251, .263, .273, .286, .298, UPPER, .331, .344, .355, .369];
  const lower = k.level === 2 ? [.369, .44, .59] : k.level === 1 ? [.369, .413, .49, .539, .565, .586] : [.369, .38, .394, .411, .436, .461, .489, .51, .525, .534, .547, .558, .566, .575, .587];
  const cloth = (a: number, d: number, lift = 0) => {
    if (d < 0) return opening(a, (1 + d) / .99);
    const [w, r, z] = section(rows, d), x = sin(a), f = cos(a), armpit = hill((d - .135) * 25);
    const bend = hill((d - UPPER) * 10), inner = .56 + .36 * f - .13 * x;
    const fold = .007 * crease((d - .249 + .028 * x - .011 * sin(2 * a)) * 86) * (.7 + .3 * f)
      + .009 * crease((d - .288 - .016 * x + .012 * f) * 97) * inner
      + .008 * crease((d - .355 + .024 * x - .012 * sin(a + .7)) * 88) * inner
      + .005 * crease((d - .388 + .027 * sin(a + 1)) * 93)
      + .005 * crease((d - .529 + .012 * sin(2 * a)) * 112)
      + .004 * sin(a * 6 + d * 23) * (armpit + bend * .45 + .65 * hill((d - .542) * 12));
    const D = d - .036 * x * armpit, plump = lift + fold, taper = unit((d - .323) / .232);
    const radius = .81 + .19 * taper * taper * (3 - 2 * taper);
    const p: V = [s * (.19 + x * (w * radius + plump) - .001 * armpit), .45 - D, z - f * (r * radius + plump)];
    const shade = .965 + 13 * fold - .24 * armpit * max(0, -x) - .26 * bend * max(0, f) - .1 * hill((d - .565) * 52);
    return stitch(p, a / tau, D, arm, low, unit((D - UPPER) / .168 + .5), shade, .21 + .51 * bend * (1 - inner), unit(.47 + 38 * fold), .26 * bend);
  };
  k.sew(Piece.Coat, Panel.Sleeve, arc, [...armhole, ...upper], cloth, s < 0);
  k.sew(Piece.Arms, Panel.Sleeve, arc, lower, cloth, s < 0);
  if (k.level < 2) {
    const edge = k.level ? [[.549, .005], [.59, .008]] : [[.544, -.003], [.545, .006], [.552, .009], [.581, .011], [.588, .009], [.591, -.004]];
    k.sew(Piece.Arms, Panel.Facing, arc, edge.map((_, i) => i), (a, i) => cloth(a, edge[i][0], edge[i][1]), s < 0);
  }
}

/** The seam starts under the seat, runs up the side of the hip, then follows both bones to the ankle.
 * The cloth easing over the patella belongs to neither half of the trouser leg in particular. */
function trousers(k: Cut, s: number) {
  const thigh = s < 0 ? 3 : 8, shin = thigh + 1, arc = samples(k.pick(20, 12, 8), -PI / 2, 1.5 * PI);
  const rows: Section[] = [
    [-.089, .033, .047, .014], [-.067, .075, .088, .011], [-.027, .094, .118, .009], [.013, .098, .117, -.003],
    [.073, .101, .112, -.002], [.145, .098, .106, -.004], [.215, .095, .098, -.01], [.28, .086, .092, -.011],
    [.337, .077, .081, -.006], [.394, .073, .073, -.001], [.424, .073, .074, -.008], [THIGH, .073, .075, -.007],
    [.466, .07, .072, -.005], [.501, .068, .07, -.001], [.552, .07, .077, .011], [.618, .069, .074, .01],
    [.671, .062, .068, .011], [.745, .055, .059, .004], [.78, .054, .059, .005], [.805, .048, .053, .004], [.832, .039, .042, 0], [.853, .025, .032, 0],
  ];
  const leg = (a: number, d: number, lift = 0) => {
    const [w, r, z] = section(rows, d), x = sin(a), f = cos(a);
    const bend = hill((d - THIGH) * 10), front = max(0, f), tuck = hill((d - .1) * 9), calf = hill((d - .568) * 14);
    const fold = .009 * crease((d - .106 + .021 * x + .043 * f) * 61) * (.63 + .37 * x)
      + .008 * crease((d - .179 + .054 * x - .017 * f) * 58) * (.58 + .42 * f)
      + .006 * crease((d - .319 - .041 * x - .02 * sin(2 * a + 2)) * 76)
      + (.85 - .55 * f) * (.006 * crease((d - .388 + .024 * x) * 91) + .006 * crease((d - .491 - .028 * x + .019 * f) * 76))
      + .006 * crease((d - .756 + .018 * sin(a * 2)) * 71)
      + .004 * sin(a * 5 + d * 21) * (tuck + .57 * calf + hill((d - .79) * 15));
    const H = lift + fold, outer = .006 * sin(d * 10.2) * (1 - bend);
    const p: V = [s * (.092 + outer + x * (w + H) + calf * .006), -d, z - f * (r + H) - .009 * front ** 5 * bend];
    const shade = .96 - .22 * tuck - .16 * bend * max(0, -f) - .16 * max(0, -x) + 11 * fold;
    return stitch(p, a / tau, d, thigh, shin, unit(.5 + (d - THIGH) / .215), shade, .19 + .78 * bend * front, unit(.45 + 33 * fold));
  };
  const ds = k.level === 2 ? [-.07, .04, .2, .355, THIGH, .5, .59, .823] : k.level === 1 ?
    [-.085, -.032, .036, .097, .147, .226, .298, .343, .381, .41, THIGH, .47, .503, .577, .665, .762, .839] :
    [-.088, -.069, -.043, -.014, .018, .045, .068, .084, .102, .122, .144, .165, .186, .209, .253, .287, .303, .319, .334, .352, .369, .381, .396, .412, .426, THIGH, .457, .472, .49, .51, .54, .575, .614, .662, .7, .728, .748, .766, .782, .799, .822, .84, .853];
  k.sew(Piece.Legs, Panel.Trouser, arc, ds, leg, s < 0);
  if (k.level < 2) {
    const end = k.level ? [[.77, .013], [.814, .015]] : [[.764, 0], [.769, .009], [.773, .011], [.808, .015], [.814, .015], [.817, -.003]];
    k.sew(Piece.Legs, Panel.Sock, arc, end.map((_, i) => i), (a, i) => leg(a, end[i][0], end[i][1]), s < 0);
  }
}

function seat(k: Cut) {
  const rows: Section[] = [[-.119, .069, .068, .018], [-.112, .122, .106, .023], [-.086, .151, .126, .025],
    [-.051, .171, .132, .023], [-.009, .181, .132, .018], [.041, .17, .121, .009], [.094, .139, .097, .004]];
  k.sew(Piece.Coat, Panel.Seat, samples(k.pick(28, 16, 8), -PI, PI), k.level === 2 ? [-.115, -.02, .072] : rows.map(row => row[0]), (a, y) => {
    const [w, d, z] = section(rows, y), x = sin(a), rear = -cos(a), seam = hill(x * 9) * max(0, rear);
    return stitch([x * w, y + .007 * seam, z + d * rear - .013 * seam], a / tau, y, 0, 0, 0, .86 + y - .15 * seam);
  }, true);
}

/** Cut the pocket flaps, fly, lapels, piping and belt from the same surface, a few millimetres out.
 * Tuck the bottom edge in. The outside edge of a lapel rolls away from the lining. */
function trim(k: Cut) {
  if (k.level === 2) return;
  const line = (piece: Piece, panel: Panel, rows: number[][], thick: number, sections: number, roll = 0) =>
    k.sew(piece, panel, samples(sections), rows.map((_, i) => i), (u, i) => {
      const [y, left, right, on = 1] = rows[i], a = left + (right - left) * u;
      const p = coat(a, y, thick * on + roll * sin(u * PI));
      p.shade = .73 + .26 * on; p.wear = .71 * (1 - sin(PI * u)); return p;
    }, rows[0][1] < rows[0][2], false);
  const zip = samples(k.pick(24, 11, 4), .038, .483).map(h => [h, -.084, .084]);
  line(Piece.Wax, Panel.Tape, zip, .006, 3, .002);
  const brass = (a: number, h: number, size: number) => {
    const spot = coat(a, h, .014).p;
    k.oval(Piece.Wax, Panel.Buckle, 0, spot, [size, size, .004], 8);
  };
  for (const s of sides) {
    const pocket = (h: number, a: number, b: number, height: number) => {
      const patch = (level: number, inset = 0, on = 1) => [h + height * level, (a + inset) * s, (b - inset) * s, on];
      line(Piece.Wax, Panel.Pocket, [patch(0, .036, 0), patch(.044, .018), patch(.21), patch(.54), patch(.95), patch(1, .014, .5)], .009, 5, .001);
      line(Piece.Wax, Panel.Pocket, [patch(.67, .04, .56), patch(.688, .014), patch(.77), patch(.94), patch(1, 0, .12)], .016, 5, .002);
      if (!k.level) brass((a + b) * s * .5, h + height * .79, .008);
    };
    pocket(.273 + s * .012, .207, .864, .113);
    pocket(.042, .35, 1.025, .092);
    // A pair of box pleats in the back, caught into the yoke above and the belt below.
    line(Piece.Wax, Panel.Back, samples(k.level ? 6 : 14, .182, .396).map(y => {
      const a = PI + s * (.607 + (y - .17) * .51);
      return [y, a - .075, a + .075, sin((y - .182) * 14.68)];
    }), .004, 3, .005);
    for (const a of [.885, 2.34]) {
      const loop = (h: number, on: number) => [h, s * (a - .066), s * (a + .066), on];
      line(Piece.Wax, Panel.Pocket, [loop(.128, -.35), loop(.139, .52), loop(.15, .92), loop(.178, 1), loop(.189, .61), loop(.199, -.35)], .016, 3, .001);
    }
    const robe = [[.149, -.122, .02], [.178, -.077, .166], [.232, .027, .34], [.282, .116, .483],
      [.329, .203, .578], [.393, .34, .79], [.413, .394, .675], [.437, .45, .773], [.481, .54, .779], [.518, .53, .827]];
    line(Piece.Gown, Panel.Facing, robe.map(([h, a, b]) => [h, s * a, s * b]), .014, 6, .009);
  }
  const storm = [[.384, -.003], [.386, .013], [.393, .012], [.404, .009], [.422, .007], [.452, .005], [.477, -.002]];
  k.sew(Piece.Wax, Panel.Yoke, samples(k.level ? 9 : 16, -.75, .75), storm.map((_, i) => i), (r, i) => {
    const [h, out] = storm[i], y = h - .016 * cos(r * 3) + .006 * sin(5*r);
    const p = coat(PI + r, y, out * (1 - (r/.75)**6) - .003 * (r/.75)**8);
    p.v = h; p.shade = i === 0 ? .5 : .965; p.wear = i === 1 ? .83 : .28;
    return p;
  }, true, false);
  const shawl = [[.467, .128, .096], [.465, .14, .125], [.479, .149, .136], [.495, .15, .136], [.522, .136, .119], [.539, .11, .105], [.546, .093, .094], [.535, .077, .084]];
  k.sew(Piece.Gown, Panel.Collar, samples(k.level ? 16 : 32, .59, tau - .59), shawl.map((_, i) => i), (a, i) => {
    const [h, w, d] = shawl[i], front = max(0, cos(a)), y = h - .04 * front + .006 * sin(3*a + .24) + .004 * cos(2*a);
    return stitch([(w + .017 * (1 - front)) * sin(a), y, -.013 - d * cos(a) + .032 * max(0, -cos(a))], a * .123, i * .016, 0, 0, 0, i === 0 ? .56 : .92 - .19 * front);
  }, true, false);
  line(Piece.Gown, Panel.Bib, [[.181, -.035, .035], [.26, -.181, .181], [.32, -.284, .284], [.387, -.412, .412], [.412, -.479, .479], [.437, -.532, .532], [.462, -.58, .58], [.485, -.601, .601], [.519, -.612, .612]], .009, 10);
  // A turned collar over the shirt, and a placket with two pearl buttons between the lapels.
  for (const s of sides) {
    const collar = [[.423, .274, .277], [.44, .181, .327], [.469, .027, .427], [.491, .098, .529], [.521, .135, .548], [.531, .126, .522]];
    line(Piece.Gown, Panel.ShirtEdge, collar.map(([h, a, b]) => [h, s * a, s * b]), .022, 5, .004);
  }
  line(Piece.Gown, Panel.ShirtEdge, [[.215, -.046, .073], [.293, -.067, .067], [.38, -.067, .067], [.462, -.082, .082]], .012, 3, .002);
  for (const h of [.32, .399]) k.oval(Piece.Gown, Panel.Button, 0, coat(0, h, .017).p, [.008, .008, .003], k.pick(10, 6, 5));
  for (const s of sides) line(Piece.Gown, Panel.Belt, [[.024, .124, .264], [.056, .079, .231], [.08, .052, .194], [.117, .089, .223], [.16, .042, .17]].map(([h, a, b]) => [h + (s > 0 ? .021 : 0), s * a, s * b]), .018, 3, .007);
  k.oval(Piece.Gown, Panel.Belt, 0, [.002, .168, -.147], [.051, .032, .026], k.pick(12, 7, 5), .011);
  if (!k.level) for (const y of [.095, .217, .28, .347, .41, .467]) brass(.023, y, .0073);
}

export function body(k: Cut) {
  jacket(k); trim(k); seat(k);
  for (const s of sides) { sleeve(k, s); trousers(k, s); }
}
