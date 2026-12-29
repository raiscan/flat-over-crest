/** The two residents of the Plinth. Everything below the belt lives in soles.ts. */
import { CO_DRIVERS, type CoDriverId } from '../../src/contracts.ts';
import { LOWER, UPPER } from '../../src/gfx/shed/crew.ts';
import { type Press, type V, O, X, Y, Z, mul, steps } from './press.ts';
import { colour, legs } from './soles.ts';
import { cos, pebble, sin, tau, thread } from './flint.ts';

const sides = [-1, 1], ink = 'ink', gold = 'honey', light = 'ivory';
const down = mul(Y, -1);

function waistcoat(p: Press, name: string, skin: string, pilot: boolean) {
  const cloth = pilot ? 'lagoon' : 'plum', trim = pilot ? 'sea' : 'berry', n = p.count(22, 12, 7);
  // Shoulder seams sit on the two pivots. The cut-out under the arm leaves the elbow free.
  const cut = (m: string, rows: number[][]) => p.skin(name, m, steps(n, 0, tau), rows.map((_, i) => i), (a, i) => {
    const [y, w, d] = rows[i]; return [w * sin(a), y, d * cos(a)];
  }, (a, i) => [sin(a), i === 0 ? -.52 : i === rows.length - 1 ? .52 : 0, 1.3 * cos(a)], undefined, 1, true);
  cut(cloth, [[-.078, .08, .04], [-.035, .169, .118], [.155, .173, .133], [.32, .21, .145], [.428, .218, .123], [.482, .174, .104], [.526, .058, .064]]);
  cut('leather', [[.049, .178, .129], [.057, .185, .133], [.112, .184, .139], [.119, .178, .132]]);
  cut(trim, [[.435, .214, .128], [.48, .187, .115], [.51, .13, .09]]);
  p.lathe(name, skin, O, Y, [[.49, .077], [.55, .086], [.61, .093]], n);
  cut(gold, [[.486, .143, .106], [.513, .133, .097], [.531, .096, .089]]);
  if (p.lod === 2) return;
  for (const s of sides) {
    // Crossed shoulder straps, fastened to a carved toggle at the back.
    thread(p, name, 'leather', [[s * .145, .096, -.08], [s * .147, .27, -.108], [s * .139, .428, -.104],
      [s * .126, .5, -.066], [s * .128, .51, .024], [s * .12, .45, .1], [0, .255, .153], [-s * .139, .098, .092]], .026, X);
    if (!p.lod) for (let i = 0; i < 4; i++)
      pebble(p, name, 'twine', [s * .132, .398 - .047 * i, -.128], [.009, .006, .008], 6);
  }
  pebble(p, name, 'wood', [0, .256, .156], [.05, .043, .027], 10);
  pebble(p, name, gold, [.005, .26, .179], [.027, .022, .009], 8);
  p.tube(name, light, [-.041, .362, -.143], [.047, .361, -.145], .011, 6, true);
}

function arm(p: Press, name: string, skin: string, pilot: boolean, s: number) {
  const t = s > 0 ? '_R' : '_L', a = name + 'arm' + t, b = name + 'sleeve' + t, n = p.count(12, 8, 5);
  p.lathe(a, pilot ? 'lagoon' : 'plum', O, down, [[-.061,.005], [-.045,.058], [.023,.083], [.104,.076], [.145,.08]], n);
  p.lathe(a, 'cord', O, down, [[.105,.076], [.117,.081], [.146,.08], [.148,.073]], n);
  p.lathe(a, skin, O, down, [[.132,.06], [.185,.069], [UPPER,.053], [UPPER + .048,.021]], n);
  p.lathe(b, skin, O, down, [[-.042,.002], [-.019,.05], [.071,.064], [.154,.055], [LOWER - .049,.036], [LOWER,.046]], n);
  p.lathe(b, 'leather', O, down, [[.185,.054], [.217,.055], [.279,.047], [.284,.04]], n);
  if (p.lod < 2) for (const y of [.197, .255]) p.lathe(b, gold, O, down, [[y, y > .2 ? .051 : .056], [y + .013, y > .2 ? .05 : .056]], n);
  pebble(p, b, skin, [0, -LOWER, 0], [.056, .06, .051], n);
  if (p.lod === 2) return;
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * .026;
    pebble(p, b, skin, [x, -LOWER - .025, -.028], [.018, .033, .029], p.count(8, 5, 4));
  }
  pebble(p, b, skin, [-s * .043, -LOWER + .008, -.027], [.025, .046, .025], 8, s * .426);
}

function face(p: Press, node: string, s: number) {
  const skin = colour(s), side = s < 0 ? '_L' : '_R', n = p.count(22, 14, 9);
  const shape = [[-.143, .036, .046, -.033], [-.121,.103,.101,-.032], [-.065,.146,.138,-.018],
    [.01,.151,.154,-.006], [.082,.15,.14,0], [.153,.105,.106,.007], [.175,.021,.03,.012]];
  p.skin(node, skin, steps(n, 0, tau), shape.map((_, i) => i), (a, i) => {
    const [y, w, d, z] = shape[i]; return [w * sin(a), y, d * cos(a) + z];
  }, (a, i) => [sin(a), [-1, -.68, -.11, 0, .24, .74, 1][i], cos(a)], undefined, 1, true);
  for (const k of sides) {
    pebble(p, node, skin, [k * .145, -.023, -.005], [.039, .046, .028], p.count(12, 8, 5), k * -.24);
    if (!p.lod) pebble(p, node, 'sole', [k * .153, -.022, -.018], [.023, .027, .019], 9);
    // Level eyes, even at full tilt.
    pebble(p, node, light, [k * .059, .023, -.141], [.044, .038, .026], p.count(14, 9, 6));
    pebble(p, node, ink, [k * .054, .022, -.164], [.018, .023, .008], p.count(10, 7, 5));
    if (!p.lod) pebble(p, node, light, [k * .054 - .005, .032, -.171], [.005, .006, .003], 6);
    const cheek = 'wind' + side;
    pebble(p, cheek, skin, [.096 * k, -.029, -.107], [.051, .039, .046], p.count(12, 8, 5));
    if (p.lod < 2) {
      for (let j = 0; j < 3; j++) pebble(p, cheek, s > 0 ? 'lagoon' : 'honey', [k * (.104 + j * .012), -.035 + .004 * j, -.154 + .005 * j], [.005, .009 - j * .001, .004], 6, -.4 * k);
    }
  }
  pebble(p, node, ink, [0, -.079, -.151], [.052, .009, .007], p.count(13, 8, 5));
  // When their breath goes, so do the stiff upper lips.
  const pant = 'pant' + side;
  pebble(p, pant, 'plum', [0, -.082, -.152], [.054, .032, .014], p.count(12, 8, 5));
  pebble(p, pant, 'berry', [.008, -.109, -.173], [.037, .045, .017], p.count(11, 7, 5), .16);
  if (!p.lod) p.tube(pant, 'plum', [.006, -.096, -.19], [.012, -.123, -.189], .002, 5);
  for (const k of sides) pebble(p, pant, 'sole', [k * .093, -.046, -.142], [.037,.021,.019], p.count(10, 6, 4));
}

type Hair = 'hair' | 'rust' | 'chalk' | 'ink' | 'heart';
type Trim = 'smooth' | 'points' | 'bun' | 'braid' | 'curls' | 'brim';
type Chin = 'bare' | 'curl' | 'tusk' | 'beard' | 'mutton';
/** Shape of the hair and chin, spectacles, slope of the eyebrows, height of the nose. */
const readers: Record<CoDriverId, [Hair, Trim, Chin, boolean, number, number]> = {
  rory: ['rust', 'points', 'bare', false, -.06, 1],
  declan: ['hair', 'curls', 'bare', false, .34, .68],
  veikko: ['chalk', 'smooth', 'tusk', false, .09, 1.2],
  gran: ['chalk', 'bun', 'bare', true, .23, .63],
  arthur: ['chalk', 'brim', 'curl', true, -.08, 1.12],
  dai: ['hair', 'curls', 'beard', false, .31, 1.14],
  fabian: ['heart', 'points', 'curl', false, -.38, .89],
  ravi: ['ink', 'smooth', 'mutton', true, -.22, .87],
  gravel: ['hair', 'brim', 'bare', false, -.28, .86],
  monty: ['ink', 'smooth', 'curl', false, .03, 1.22],
  hamish: ['rust', 'braid', 'beard', false, .08, 1.14],
  isla: ['rust', 'bun', 'bare', false, .27, .75],
  penny: ['ink', 'braid', 'bare', false, -.32, .82],
  nigel: ['hair', 'brim', 'tusk', false, -.43, 1.25],
};
function features(p: Press, id: CoDriverId | null) {
  const [hair, cut, chin, glasses, scowl, nose] = id ? readers[id] : ['hair', 'smooth', 'bare', false, -.09, .91] as const;
  const skin = colour(id ? -1 : 1), node = id ? 'face_' + id : 'crew_pilot_head';
  const n = p.count(10, 7, 4), cropped = cut === 'brim' || !id, hat = id === 'nigel' ? 'moss' : id === 'arthur' ? 'leather' : !id ? 'lagoon' : 'berry';
  // Broad carved noses, with just enough room for the wire round the spectacles.
  pebble(p, node, skin, [0, -.016, -.164], [.035 * nose, .032, .039 * nose], n);
  pebble(p, node, cropped ? hat : hair, [0, .113, .022], [.166, .094, .163], p.count(16, 10, 5), .05);
  if (p.lod === 2) return;
  pebble(p, node, hair, [0, .022, .075], [.148, .132, .105], n);
  if (!p.lod) for (const k of sides) pebble(p, node, 'plum', [k * .015, -.034, -.165 - .032 * nose], [.007, .005, .004], 6);
  for (const k of sides) {
    const extra = id === 'declan' || id === 'fabian' ? k * .014 : 0;
    pebble(p, node, hair, [k * .059, .065 + extra, -.131], [.053, .012, .021], n, scowl * k);
    if (chin === 'mutton' || chin === 'beard')
      pebble(p, node, hair, [k * .128, -.058, -.053], [.034, .072, .045], n, k * -.16);
    if (chin === 'tusk' || chin === 'curl') {
      const high = chin === 'curl';
      thread(p, node, hair, [[0, -.044, -.18], [k * .044, -.049, -.182], [k * .077, -.056, -.157],
        [k * .098, high ? -.038 : -.078, -.153], [k * .109, high ? -.036 : -.123, -.157]], high ? .014 : .024, Z, n, 1, true);
    }
    if (id === 'monty') {
      // Going grey at the temples and at the very tips of the moustache.
      thread(p, node, 'flint', [[k * .102, .138, -.071], [k * .133, .111, -.062], [k * .15, .071, -.036], [k * .154, .043, -.025], [k * .147, -.004, -.016]], .022, Z, 8, 1, true);
      thread(p, node, 'flint', [[k * .061, -.055, -.178], [k * .077, -.056, -.158], [k * .097, -.038, -.154], [k * .111, -.035, -.158]], .015, Z, 6, 1, true);
      if (!p.lod) {
        thread(p, node, 'shale', [[k * .104, .144, -.078], [k * .134, .11, -.083], [k * .151, .072, -.057], [k * .154, .044, -.046], [k * .147, -.004, -.016]], .007, Z, 5, 1, true);
        thread(p, node, 'shale', [[k * .062, -.05, -.189], [k * .08, -.055, -.174], [k * .107, -.034, -.167]], .004, Z, 5, .75, true);
      }
    }
    if (glasses) {
      const r = id === 'gran' ? .044 : .039, metal = id === 'gran' ? 'honey' : 'leather';
      thread(p, node, metal, steps(p.count(18, 10, 6), 0, tau).map(t => [k * .061 + r * sin(t), .015 + r * .87 * cos(t), -.176]), .005, Z, 4);
      p.tube(node, metal, [k * .105, .019, -.175], [k * .155, .006, .002], .005, 4);
      p.tube(node, metal, [k * .025, .026, -.176], [0, .033, -.176], .005, 4);
    }
    if (cut === 'braid') for (let j = 0; j < 5; j++)
      pebble(p, node, j === 3 ? gold : hair, [k * (.137 + .009 * sin(j * 2)), .046 - j * .065, .106 + .014 * j], [.044 - j * .004, .06, .047], n);
    if (!id || id === 'fabian' || id === 'isla' || id === 'gran') {
      pebble(p, node, id === 'gran' ? light : gold, [k * .163, -.059, -.016], [.018, .017, .018], 7);
      if (id === 'fabian') pebble(p, node, 'sea', [k * .163, -.083, -.016], [.01, .022, .01], 6);
    }
  }
  if (chin === 'beard') {
    for (const k of [-1, 0, 1]) pebble(p, node, hair, [.07 * k, -.114, -.083], [.073, .079 - .027 * Math.abs(k), .073], n, k * .36);
  }
  if (cropped) {
    const top = !id ? 'honey' : 'ivory';
    p.lathe(node, top, O, Y, [[.082, .157], [.092, .172], [.118, .17], [.124, .151]], p.count(18, 10, 6));
    if (id) pebble(p, node, hat, [0, .098, -.12], [.167, .023, .107], n, -.08);
    else {
      // The driver wears a braided crown, tied at the nape with two ends sticking up.
      for (const k of sides) {
        thread(p, node, 'sea', [[0, .124, .155], [k * .078,.157,.171], [k * .109,.206,.145], [k * .074,.212,.094], [0,.131,.172]], .022, Z, 7);
        p.tube(node, 'twine', [k * .026, .089, .168], [k * .059, -.059, .217], .017, 6, true);
      }
      pebble(p, node, light, [0, .104, -.171], [.032, .027, .012], n);
      pebble(p, node, 'sea', [0, .103, -.181], [.017, .017, .009], n);
    }
  }
  if (cut === 'curls' || cut === 'points') for (let i = -3; i <= 3; i++) {
    const a = i * .49;
    if (cut === 'curls') pebble(p, node, hair, [.132 * sin(a), .12 + .017 * cos(i * 8), -.127 * cos(a)], [.051, .052, .051], n);
    else {
      const j = id === 'fabian' ? 1.45 : 1;
      p.lathe(node, hair, [.127 * sin(a), .125, -.094 * cos(a)], [.25 + .36 * sin(a), 1, .26], [[0,.044], [.047,.041], [(.082 + .024 * cos(i * 4)) * j,.003]], 7);
    }
  }
  if (cut === 'bun' || !id) {
    pebble(p, node, hair, [0, .142, .156], [.087, .076, .086], n);
    if (id) p.tube(node, gold, [-.103, .103, .166], [.102, .193, .166], .008, 6, true);
  }
}

export function people(p: Press) {
  for (const s of sides) {
    const pilot = s > 0, prefix = pilot ? 'crew_pilot_' : 'crew_scribe_';
    waistcoat(p, prefix + 'chest', colour(s), pilot); face(p, prefix + 'head', s);
    for (const k of sides) arm(p, prefix, colour(s), pilot, k);
    legs(p, s);
  }
  features(p, null);
  for (const id of CO_DRIVERS) features(p, id);

  // Two rights, a jump and a blank bit. Still writing.
  p.box('notes', 'shale', O, [.372,.285,.038], .016);
  p.box('notes', 'flint', [0,0,.019], [.342,.25,.004]);
  p.lathe('chisel', 'flint', O, Y, [[-.124,.001], [-.077,.017], [.074,.024], [.091,.011]], 7);
  if (p.lod === 2) return;
  p.lathe('chisel', 'twine', O, Y, [[-.041,.021], [.03,.025]], 7);
  for (const sign of [-1,1]) for (const y of [.065, -.04]) {
    const x = .069 * sign;
    thread(p, 'notes', 'chalk', [[x - .028,y - .032,.024], [x - .028,y - .015,.024],
      [x - .028 * sign,y + .014,.024], [x + .032,y + .014,.024]], .005, Z, 4);
    for (const k of sides) p.tube('notes', 'chalk', [x + .011,y + .035 * k + .014,.024], [x + .032,y + .014,.024], .005, 4);
  }
  for (const s of sides) p.tube('notes', 'flint', [.156 * s, .107, .024], [.156 * s,.107,-.024], .011, 6, true);
}
