/** The open-air crew. A coat, a helmet and eight sleeves and trouser legs, drawn about their joints. */
import { helmet, muffled, muffler, type Helmet } from './helmets.ts';
import type { Cloth } from './onesies/suit.ts';
import { KNOT } from '../../src/gfx/shed/bikes.ts';
import { ARCH, Figure, offset, LOWER, SHIN, THIGH, UPPER } from '../../src/gfx/shed/crew.ts';
import { type Press, type V, type UV, O, X, Y, Z, mul, plus, steps } from './press.ts';

export type Clothes = 'rally' | 'cross' | 'tweed' | 'gown' | 'wax' | 'chef' | 'onesie';
interface Outfit {
  cloth?: Cloth; passenger?: boolean; headOnly?: boolean; flatBoots?: boolean; /** boots of their own with an iron sole, of this material */ iron?: string;
  helmet?: Helmet; /** the two free ends on a moving joint */ tails?: boolean;
  /** A clear spot in the livery for the stripe on the helmet. */ stripe?: [number, number];
}
const dye = (base: V, roughness = .82, clearcoat = 0) => ({ base, roughness, clearcoat });
export const crewMaterials = {
  helmet: dye([.84, .81, .7], .27, .8), visor: dye([.009, .033, .052], .105, 1),
  kid: dye([.024, .019, .018], .56), serge: dye([.028, .048, .095]), wool: dye([.79, .747, .64]),
  scarlet: dye([.58, .029, .015], .5), sky: dye([.045, .257, .456]), mustard: dye([.81, .44, .048], .61),
  tweed: dye([.216, .127, .06]), wax: dye([.079, .113, .056], .58),
};
const { sin, cos, PI, max, min } = Math, front = mul(Z, -1), sides = [-1, 1];

// Horizontal sections. Height, half width, half depth, offsets towards the back and right.
type Ring = [number, number, number?, number?, number?];
function cut(p: Press, name: string, m: string, n: number, rows: Ring[], shade = 1, uv?: UV) {
  const ring = (u: number, i: number): V => {
    const [y, w, d = w, z = 0, x = 0] = rows[i]; return [x + sin(u) * w, y, z - cos(u) * d];
  };
  p.skin(name, m, steps(n, -PI, PI), rows.map((_, i) => i), ring, (u, i) => {
    const a = ring(u, max(0, i - 1)), b = ring(u, min(i + 1, rows.length - 1));
    const x = sin(u) * (rows[i][2] ?? rows[i][1]), z = -cos(u) * rows[i][1];
    return [x * (b[1] - a[1]), x * (a[0] - b[0]) + z * (a[2] - b[2]), z * (b[1] - a[1])];
  }, uv, shade, true);
}

/** A small strip following the surface underneath. Each row gives height, left, right, depth at the middle, depth at the sides. */
function strip(p: Press, name: string, m: string, rows: number[][], face = -1, shade = 1) {
  p.skin(name, m, [0, .5, 1], rows.map((_, i) => i), (u, i) => {
    const [y, a, b, z, edge = z] = rows[i]; return [a + (b - a) * u, y, (z + (edge - z) * (2 * u - 1) ** 2) * face];
  }, mul(Z, face), undefined, shade);
}

function hood(p: Press, name: string, clothes: Clothes, { passenger, stripe, cloth }: Outfit) {
  const race = clothes === 'cross', vintage = clothes === 'wax' || clothes === 'tweed', cook = clothes === 'chef';
  const shell = cloth ? cloth.hood : passenger ? 'scarlet' : 'helmet', trim = cloth && !cloth.split ? cloth.trim : passenger ? 'helmet' : race ? 'mustard' : clothes === 'tweed' ? 'tweed' : 'scarlet';
  const n = p.count(24, 12, 8), near = !p.lod;
  const crown: Ring[] = [[.064, .136, .153], [.102, .12, .136], [.134, .088, .101], [.152, .051, .058], [.161, .001]];
  const basin: Ring[] = [[-.13, .06, .09, -.031], [-.118, .115, .143, -.025], [-.08, .133, .16, -.019], [-.016, .141, .161, -.006], [.035, .14, .16]];
  // A dark hood seals the opening behind the flying goggles. Nothing of a face ever shows.
  if (vintage || race) {
    cut(p, name, 'kid', n, p.lod === 2 ? [[-.137, .09], [.03, .131, .15]] :
      [[-.144, .073, .079], [-.11, .093, .129, -.022], [-.057, .116, .148, -.016], [.043, .133, .154], [.073, .095]]);
    if (p.lod < 2) {
      const cap = (a: number, y: number): V => {
        const t = (y + .1) / .154, u = a * (1.61 + .47 * t ** 5), r = 1 - .15 * (1 - t) ** 4;
        return [.139 * r * sin(u), y - .018 * sin(a) ** 2 * (1 - t), .154 * r * cos(u)];
      };
      p.skin(name, shell, steps(n, -1, 1), near ? [-.1, -.063, .024, .054] : [-.1, .024, .054], cap, (a, y) => { const v = cap(a, y); v[1] *= .38; return v; });
      p.skin(name, 'kid', steps(n, -1, 1), [0, 1], (a, v) => mul(cap(a, -.1), 1 - .57 * v), mul(Y, -1));
      for (const s of sides) {
        p.tube(name, 'kid', cap(s, -.1), cap(s, .055), .01, 6);
        p.tube(name, 'kid', cap(s, -.1), [s * .048, -.135, -.055], .012, 6);
      }
    }
    cut(p, name, shell, n, p.lod === 2 ? [[.039, .14, .156], crown[1], crown[4]] : [[.047, .14, .156], ...crown]);
  } else {
    cut(p, name, shell, n, p.lod === 2 ? [basin[1], basin[3], crown[0], crown[2], crown[4]] : [...basin, ...crown]);
  }
  if (p.lod < 2) {
    // A broad painted band over the crown, visible in the chase camera.
    const hoop = (a: number, u: number): V => {
      const x = .031 * u, k = 1 - .029 * u * u;
      return [x, .048 + .116 * k * sin(a), -.16 * k * cos(a) + .009 * cos(a) * sin(a)];
    };
    if (!cook) p.skin(name, stripe ? 'paint' : trim, steps(p.count(18, 9, 5), .22, PI - .05), [-1, 0, 1], hoop,
      a => [0, sin(a), -cos(a)], stripe ? () => stripe : undefined);
    if (!vintage && !race) cut(p, name, 'kid', n, [[-.135, .081, .111, -.029], [-.126, .111, .138, -.024], [-.114, .12, .15, -.022]]);
  }
  if (vintage && p.lod < 2) {
    p.skin(name, 'tweed', steps(n, -2.15, 2.15), [-.005, .032], (u, y) => [.145 * sin(u), y, .164 * cos(u)], u => [sin(u), 0, cos(u)]);
    p.tube(name, 'kid', [-.032, .023, -.172], [.032, .023, -.172], .008, 6);
    for (const s of sides) {
      const axis: V = [.398 * s, 0, -.917], lens: V = [.059 * s, .016, -.154];
      const rim = (m: string, profile: number[][]) => {
        const from = p.node(name).parts.length;
        p.lathe(name, m, lens, axis, profile, p.count(16, 7, 6));
        const part = p.node(name).parts[from];
        for (let i = 1; i < part.position.length; i += 3) part.position[i] = lens[1] + (part.position[i] - lens[1]) * .775;
      };
      rim('kid', [[-.038, .045], [-.014, .068], [.006, .067], [.013, .056]]);
      rim('mustard', [[.007, .06], [.016, .058], [.016, .051]]);
      rim('visor', [[.013, .054], [.022, .041], [.025, .001]]);
      if (near) {
        const at: V = [s * .137, .009, -.047];
        p.tube(name, 'kid', at, plus(at, X, .012 * s), .025, 10, true);
        p.tube(name, 'mustard', plus(at, X, .012 * s), plus(at, X, .015 * s), .007, 8, true);
      }
    }
  } else {
    // Curved shield with a proud seal, narrowed at the hinges.
    const shield = (m: string, width: number, depth: number, edge: number) => p.skin(name, m, steps(p.count(18, 8, 6), -width, width),
      near ? [-1, -.64, .45, 1] : [-1, 1], (a, v) => {
        const k = 1 - v * v * .038;
        return [(.147 + depth) * k * sin(a), .012 + v * (.032 + .022 * cos(a) + edge), -(.177 + depth) * k * cos(a) - .013];
      }, (a, v) => [sin(a), v * .29, -cos(a)]);
    if (p.lod < 2) shield(race ? 'mustard' : 'kid', 1.653, 0, .007);
    shield('visor', 1.48, .0045, 0);
    if (near) for (const s of sides) {
      p.lathe(name, 'kid', [s * .137, .016, -.01], mul(X, s), [[0, .019], [.014, .018], [.015, .001]], 12);
      p.tube(name, 'helmet', [s * .15, .016, -.01], [s * .153, .016, -.01], .008, 8, true);
    }
    if (race) {
      const chin = (a: number, t: number): V => [(.138 - .026 * t * t) * sin(a), -.084 + .046 * t + .032 * (1 - cos(a)), -.052 - (.166 - .023 * t * t) * cos(a)];
      const across = steps(p.count(18, 10, 6), -1.61, 1.61);
      p.skin(name, 'serge', across, near ? [-1, -.7, .2, .86, 1] : [-1, .1, 1], chin, (a, t) => [sin(a), .57 * t, -cos(a)]);
      if (near) for (const h of sides) p.skin(name, 'kid', across, [0, 1], (a, v) => plus(chin(a, h), Z, v * .065 * cos(a)), mul(Y, h));
      const peak = (a: number, v: number): V => [a * (.129 + .028 * v), .122 - .068 * a * a - .035 * v ** 3, -.061 - .208 * v + .076 * a * a];
      p.skin(name, shell, steps(p.count(12, 8, 4), -1, 1), 3, peak, Y);
      if (p.lod < 2) {
        p.skin(name, trim, steps(12, -1, 1), [0, 1], (a, v) => plus(peak(a, 1), Y, -.012 * v), front);
        for (const y of [-.104, -.086]) p.box(name, 'mustard', [0, y, -.218], [.066, .006, .012]);
        p.skin(name, 'serge', steps(n, -1.65, 1.65), [-.01, .036], (a, y) => [.146 * sin(a), y, .162 * cos(a)], u => [sin(u), 0, cos(u)]);
      }
    } else if (near) {
      strip(p, name, 'kid', [[-.105, -.026, .026, .18, .176], [-.075, -.045, .045, .183, .176]]);
      for (const y of [-.095, -.086]) p.box(name, shell, [0, y, -.184], [.053, .003, .003]);
    }
  }
}

function toque(p: Press, name: string, wide: boolean) {
  const n = p.count(24, 12, 8);
  // The crown has eight soft flutes and leans a little to one side.
  cut(p, name, 'wool', n, [wide ? [.091, .146, .165] : [.092, .124, .146], [.148, .122, .141, .003, -.012]]);
  const puff = (a: number, v: number): V => {
    const r = .16 * cos(v) * (1 + .089 * sin(8 * a));
    return [sin(a) * r - .029, .201 + .081 * sin(v) - .117 * r * sin(a), .012 - cos(a) * r];
  };
  p.skin(name, 'wool', steps(p.count(40, 20, 8), -PI, PI), steps(p.count(6, 4, 2), -.925, 1.57), puff,
    (a, v) => [(sin(a) - .56 * cos(8 * a) * cos(a)) * cos(v), sin(v) * 1.5, -(cos(a) + .56 * cos(8 * a) * sin(a)) * cos(v)], undefined, 1, true);
}

function jacket(p: Press, name: string, clothes: Clothes, coat: string, passenger: boolean, suit?: Cloth, scarf = false) {
  const n = p.count(20, 10, 6), near = !p.lod, racing = clothes === 'cross' || clothes === 'rally', bath = clothes === 'gown', wax = clothes === 'wax';
  const trim = bath ? 'wool' : wax ? 'tweed' : clothes === 'cross' ? 'mustard' : 'scarlet';
  const hem: Ring[] = [[-.089, .04, .062, .014], [-.073, .137, .095, .018], [-.022, .18, .121, .008], [.043, .187, .134]];
  const waist: Ring[] = [[.092, .181, .128], [.143, .166, .123], [.167, .159, .114], [.188, .164, .121]];
  const top: Ring[] = [[.238, .167, .121], [.322, .184, .133, -.006], [.392, .194, .132, -.006],
    [.445, .207, .115], [.473, .19, .099], [.501, .123, .083, -.005], [.514, .078, .078]];
  const fabric = suit ? suit.coat : bath ? 'wool' : 'serge';
  cut(p, name, fabric, n, near ? hem : [hem[1], hem[3]]);
  if (p.lod === 2) cut(p, name, coat, n, [hem[3], waist[1], top[2], top[4], top[6]]);
  else {
    const front: Ring[] = near ? [hem[3], ...waist, top[0], top[1]] : [hem[3], waist[1], top[1]];
    const neck: Ring[] = near ? top.slice(3) : [top[3], top[5], top[6]];
    if (racing) {
      // Sew the chevron into the torso. It follows the shoulder even when the elbows come up.
      cut(p, name, coat, n, front);
      const band = (m: string, lo: number, hi: number) => p.skin(name, m, steps(n, -PI, PI), [lo, hi], (a, v) => {
        const t = v + .34 * sin(a) ** 2 * sin(v * PI);
        return [sin(a) * (.184 + .023 * t), .322 + .123 * t, -.006 * (1 - t) - (.133 - .018 * t) * cos(a)];
      }, a => [sin(a), .1, -cos(a)], undefined, 1, true);
      band('wool', 0, .18); band(trim, .18, .58); band('wool', .58, 1);
      cut(p, name, coat, n, neck);
    } else cut(p, name, coat, n, [...front, top[2], ...neck]);
  }
  cut(p, name, 'kid', p.count(14, 8, 5), [[.491, .087, .094], [.563, .078, .084, -.025]]);
  if (p.lod === 2) return;
  // Stand the flaps and buttons just proud of the cloth, including near the armholes.
  const chest = near ? [hem[3], ...waist, ...top] : [hem[3], waist[1], top[1], top[2], top[3], top[5], top[6]];
  const depth = (x: number, y: number) => {
    const j = chest.findIndex(row => row[0] >= y), a = chest[max(0, j - 1)], b = chest[j];
    const edge = ([, w, d = w, z = 0]: Ring) => d * Math.sqrt(max(0, 1 - (x / w) ** 2)) - z;
    return edge(a) + (edge(b) - edge(a)) * ((y - a[0]) / (b[0] - a[0]) || 0);
  };
  const patch = (m: string, rows: number[][], h: number, shade = 1) => {
    p.skin(name, m, near ? 4 : 2, rows.map((_, i) => i), (u, i) => {
      const [y, a, b] = rows[i], x = a + (b - a) * u;
      return [x, y, -depth(x, y) - h];
    }, front, undefined, shade);
  };
  const collar = (m: string) => cut(p, name, m, n, [[.466, .091, .105], [.49, .128, .118], [.51, .116, .109], [.535, .095, .098]]);
  const seam = (m: string, y: number, w: number, d: number, h: number, shade = 1) =>
    cut(p, name, m, n, [[y, w, d], [y + h, w, d]], shade);
  if (suit) {
    collar(suit.trim);
    patch(suit.belly, [[.066, -.035, .035], [.093, -.083, .083], [.17, -.106, .106], [.328, -.122, .122], [.408, -.105, .105], [.47, -.04, .04]], .006);
    patch(suit.trim, [[.065, -.005, .005], [.17, -.005, .005], [.331, -.005, .005], [.487, -.005, .005]], .01);
    p.box(name, 'metal_bright', [0, .414, -.144], [.016, .04, .008]);
  } else if (bath || clothes === 'tweed') {
    // Shirt, then two folded lapels, meeting at the waist.
    patch('wool', [[.214, -.012, .012], [.324, -.053, .053], [.392, -.071, .071], [.449, -.085, .085], [.49, -.09, .09]], .005);
    for (const s of sides) {
      const lapel = bath ? 'wool' : 'tweed';
      patch(lapel, [[.177, 0, .018 * s], [.241, .013 * s, .056 * s], [.321, .034 * s, .089 * s],
        [.392, .054 * s, .14 * s], [.41, .061 * s, .09 * s]], .009, bath ? .9 : .72);
      patch(lapel, [[.392, .054 * s, .079 * s], [.44, .066 * s, .13 * s], [.491, .066 * s, .103 * s]], .012);
      if (near && !bath) patch('wool', [[.413, s * .046, s * .053], [.49, .006 * s, .069 * s]], .014);
    }
    if (bath) {
      seam(coat, .134, .177, .131, .053, .66);
      cut(p, name, coat, 10, [[.126, .033, .021, -.137, .031], [.162, .041, .035, -.136, .031], [.19, .035, .022, -.135, .031]]);
      for (const s of sides) strip(p, name, coat, [[.034 + .024 * s, s * .044, s * .092, .151], [.149, .012, .049, .155]], -1, .87);
      if (near) for (const y of [.137, .178]) seam('wool', y, .178, .132, .003);
    } else {
      patch('scarlet', [[.233, -.002, .002], [.26, -.031, .031], [.329, -.026, .026], [.395, -.016, .016],
        [.435, -.012, .012], [.462, -.026, .026], [.475, -.021, .021]], .018);
      if (near) {
        for (const y of [.108, .174]) p.tube(name, 'kid', [0, y, -.122], [0, y, -.136], .011, 8, true);
        patch('wool', [[.351, .104, .149], [.373, .116, .143]], .006);
      }
    }
  } else if (racing) {
    const armour = clothes === 'cross';
    if (!scarf) collar('serge');
    seam('kid', .138, .175, .128, .041);
    if (armour) for (const face of sides) {
      strip(p, name, 'serge', [[.182, -.086, .086, .138, .12], [.331, -.129, .129, .157, .117], [.418, -.079, .079, .146, .123]], face);
      for (const y of near ? [.208, .255, .302, .349] : [.302]) {
        const z = .157 + (y - .2) * .108, w = .076 + (y - .2) * .109;
        strip(p, name, 'kid', [[y, -w, w, z, z - .028], [y + .032, -w - .007, w + .007, z + .004, z - .024]], face);
      }
    }
    if (near) p.box(name, 'kid', [0, .151, -.129], [.076, .042, .014]);
  } else {
    if (!scarf) {
      collar(wax ? 'tweed' : 'wool');
      cut(p, name, passenger ? 'wool' : 'scarlet', n, [[.46, .1, .108], [.486, .127, .125], [.511, .12, .126], [.529, .105, .111]]);
    }
    if (wax) seam('tweed', .153, .174, .132, .04, .68);
    else for (const s of sides) patch('scarlet', [[.383 + .031 * s, .043 * s, .065 * s], [.433, .028 * s, .055 * s], [.483, 0, .033 * s]], .014);
    for (const s of sides) {
      if (wax) {
        patch(coat, [[.257, .057 * s, .126 * s], [.268, .047 * s, .137 * s], [.347, .046 * s, .135 * s]], .006, .79);
        patch(coat, [[.309, .078 * s, .106 * s], [.319, .043 * s, .138 * s], [.36, .043 * s, .138 * s]], .011);
      }
      if (near) for (const y of wax ? [.332] : [.2, .252, .304, .356, .408]) {
        const x = s * (wax ? .092 : .061), z = -depth(x, y) - (wax ? .012 : 0);
        p.tube(name, wax ? 'mustard' : 'kid', [x, y, z + .009], [x, y, z - .007], .009, 8, true);
      }
    }
  }
}

// The glove closes round the target, thumb inside. The boots and gloves belong to the lower bones.
function glove(p: Press, name: string, s: number, trim: string) {
  const y = -LOWER, n = p.count(10, 5, 4);
  if (p.lod === 2) {
    cut(p, name, 'kid', n, [[y - .047, .037], [y + .018, .061], [y + .097, .04]]);
    return;
  }
  cut(p, name, 'kid', n, [[y - .046, .032, .018, -.019], [y - .029, .052, .032, -.014],
    [y + .018, .056, .04, -.009], [y + .065, .041, .038], [y + .104, .051, .051]]);
  p.tube(name, trim, [0, y + .069, 0], [0, y + .085, 0], .049, n);
  cut(p, name, 'kid', p.count(7, 5, 4), [[y - .022, .009, .009, .033, -.017 * s],
    [y, .019, .018, .031, -.037 * s], [y + .035, .021, .02, .016, -.041 * s], [y + .056, .011, .011, .008, -.029 * s]]);
  if (!p.lod) for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .024, low = y - .05 + (i === 0 || i === 3 ? .007 : 0);
    cut(p, name, 'kid', 6, [[low, .007, .016, -.005, x], [low + .011, .0125, .035, -.002, x],
      [y - .012, .012, .041, -.002, x], [y, .009, .026, .008, x]]);
    p.tube(name, trim, [x - .007, y - .014, -.046], [x + .007, y - .014, -.046], .005, 5);
  }
}

function boot(p: Press, name: string, clothes: Clothes, passenger: boolean, iron = '') {
  const y = -SHIN, n = p.count(14, 6, 5), near = !p.lod, slipper = clothes === 'gown', shoe = clothes === 'tweed';
  const m = slipper ? passenger ? 'mustard' : 'wool' : shoe ? 'tweed' : 'kid';
  const parts = p.node(name).parts, start = parts.length;
  if (p.lod === 2) cut(p, name, m, n, [[y, .058, .137, -.053], [y + .058, .065, .145, -.057], [y + .128, .048, .069]]);
  else {
    cut(p, name, 'kid', n, [[y, .002, .002, -.057], [y, .055, .139, -.057], [y + .012, .063, .148, -.057], [y + .026, .062, .147, -.057]]);
    cut(p, name, m, n, [[y + .021, .061, .143, -.058], [y + .054, .062, .144, -.059],
      [y + .073, .059, .12, -.051], [y + .098, .055, .074, -.009], [y + .126, .052, .062, .001]], shoe ? .56 : 1);
    if (slipper) {
      // One pair of rabbits and one pair of ducks. They are still a pair after the jump.
      cut(p, name, m, p.count(10, 5, 4), [[y + .05, .049, .05, -.152], [y + .084, .062, .063, -.151],
        [y + .12, .044, .045, -.15], [y + .139, .009, .01, -.151]]);
      for (const s of sides) {
        if (near) p.tube(name, 'kid', [.025 * s, y + .102, -.194], [.025 * s, y + .102, -.206], .008, 7, true);
        if (!passenger) cut(p, name, 'wool', p.count(8, 4, 4), [[y + .114, .014, .016, -.142, .018 * s],
          [y + .164, .021, .017, -.127, .031 * s], [y + .196, .014, .014, -.11, .042 * s], [y + .204, .002, .002, -.103, .042 * s]]);
      }
      if (passenger) p.box(name, 'scarlet', [0, y + .072, -.215], [.072, .023, .062], near ? .009 : 0);
      else p.tube(name, 'scarlet', [0, y + .078, -.203], [0, y + .078, -.22], .013, 8, true);
    } else if (shoe && near) {
      for (let i = 0; i < 4; i++) {
        const z = -.115 + i * .017, h = y + .081 + i * .007;
        for (const s of sides) p.tube(name, 'kid', [-.028, h, z], [.028, h + .003 * s, z + .009 * s], .0028, 4);
      }
      for (const s of sides) for (let i = 0; i < 6; i++) {
        const at: V = [s * (.053 - .008 * i), y + .056 + i * .004, -.129 - .009 * i];
        p.tube(name, 'kid', at, plus(at, Y, .008), .003, 4, true);
      }
    }
  }
  if (iron) { // a plate under the sole, turned up at the toe, and the strap that holds it; the pose sees to the arch
    cut(p, name, iron, n, [[y - .006, .002, .002, -.057], [y - .006, .05, .131, -.057], [y - .002, .06, .143, -.057], [y + .011, .0655, .151, -.057], [y + .0125, .062, .147, -.057]]);
    if (p.lod < 2) { p.skin(name, iron, steps(p.count(10, 6, 4), -1.15, 1.15), [.008, .04], (a, h) => [.066 * sin(a), y + h, -.058 - .152 * cos(a)], a => [sin(a), 0, -cos(a)]); cut(p, name, 'serge', n, [[y + .066, .062, .131, -.052], [y + .07, .064, .128, -.052], [y + .088, .0615, .1, -.034], [y + .091, .057, .096, -.034]]); }
    return;
  }
  if (clothes === 'cross' || clothes === 'wax' && !passenger) {
    // On the pegs the shin slopes back. Turn the shoe round the arch so the ball of the foot still takes the weight.
    const a = ARCH;
    for (const part of parts.slice(start)) for (const v of [part.position, part.normal]) {
      const pivot = v === part.position ? y : 0;
      for (let i = 1; i < v.length; i += 3) {
        const dy = v[i] - pivot, z = v[i + 1];
        v[i] = pivot + dy * cos(a) - z * sin(a); v[i + 1] = dy * sin(a) + z * cos(a);
      }
    }
  }
}

function limbs(p: Press, root: string, clothes: Clothes, coat: string, passenger: boolean, flatBoots = false, suit?: Cloth, iron?: string) {
  const n = p.count(12, 6, 5), near = !p.lod, bath = clothes === 'gown', race = clothes === 'cross', rider = race || clothes === 'wax';
  const trousers = suit ? suit.limbs : bath ? 'wool' : 'serge', trim = race ? 'mustard' : bath || clothes === 'rally' ? 'wool' : clothes === 'tweed' ? 'tweed' : 'kid';
  for (const s of sides) {
    const tail = s < 0 ? '_L' : '_R', arm = root + 'arm' + tail, sleeve = root + 'sleeve' + tail, thigh = root + 'thigh' + tail, shin = root + 'shin' + tail;
    // The two halves of each joint are round and overlap right round the pivot, even when the leg is folded against the saddle.
    const cloth = (name: string, m: string, len: number, top: number, end: number, long: boolean, leg: boolean) => {
      const rows: Ring[] = [[-len - end, .002], [-len - end * .67, end * .78], [-len, end], [-len + .032, end * 1.035],
        [-len + .051, end * .97], [-len + .062, end * 1.052], [-len + .079, end], [-len * .56, top * .946, top, .006],
        [-len * .33, top * 1.011, top * 1.08, .006], [-.045, top * .956], [-.02, top * 1.018],
        [0, top], [top * .61, top * .805], [top * .94, top * .42], [top, .002]];
      const ring = near ? rows : p.lod === 1 ? [rows[0], rows[1], rows[2], rows[7], rows[9], rows[11], rows[12], rows[14]] :
        [rows[0], rows[2], rows[11], rows[14]];
      cut(p, name, m, n, ring);
      if (p.lod === 2) return;
      if (leg && bath || !leg && (race || clothes === 'rally')) {
        const bands = bath ? p.count(8, 5, 0) : 2, ink = bath ? coat : trim;
        for (let i = 0; i < bands; i++) {
          const a = (i + .5) * 2 * PI / bands, width = bath ? .061 : .168;
          const line = ring.slice(1, -1);
          p.skin(name, ink, [a - width, a + width], line.map((_, j) => j), (u, j) => {
            const [y, w, d = w, z = 0] = line[j]; return [sin(u) * (w + .002), y, z - cos(u) * (d + .002)];
          }, [sin(a), 0, -cos(a)]);
        }
      }
      if (!long && (!leg || !rider)) p.tube(name, leg ? m : trim, [0, -len - .024, 0], [0, -len + .022, 0], end * 1.128, n);
    };
    cloth(arm, suit?.limbs ?? coat, UPPER, bath ? .086 : .078, .061, true, false);
    cloth(sleeve, suit?.limbs ?? coat, LOWER - .08, .062, bath ? .062 : .047, false, false);
    cloth(thigh, trousers, THIGH, .095, .074, true, true);
    cloth(shin, trousers, SHIN - .121, .073, rider ? .05 : .064, false, true);
    if (p.lod < 2 && rider) {
      cut(p, shin, 'kid', n, [[-.434, .06, .07], [-.351, .068, .069], [-.218, .081], [-.119, .082], [-.091, .063]]);
      p.tube(shin, race ? 'helmet' : 'tweed', [0, -.166, 0], [0, -.138, 0], .085, n);
      if (near) for (const y of [-.33, -.266, -.202]) {
        p.tube(shin, 'serge', [0, y, 0], [0, y + .02, 0], .083, n);
        p.box(shin, race ? 'mustard' : 'tweed', [s * .079, y + .01, 0], [.011, .026, .049]);
      }
    }
    if (p.lod < 2 && race) {
      cut(p, shin, 'kid', n, [[-.116, .061, .066, -.013], [-.047, .082, .09, -.016], [.022, .081, .092, -.012], [.064, .056, .064, -.008], [.086, .001, .002]]);
      p.tube(arm, 'serge', [0, -.187, 0], [0, -.134, 0], .085, n);
    }
    if (suit) {
      // Leave the cuff on when an animal has feet of its own.
      for (const end of [sleeve, shin]) {
        const foot = end === shin, d = foot ? SHIN : LOWER, w = foot ? .08 : .055;
        cut(p, end, suit.limbs, n, [[-d - (foot ? 0 : .035), w * .68], [-d + .035, w, w, -.02], [-d + .155, w * .76]]);
        cut(p, end, suit.trim, n, [[-d + .069, w], [-d + .095, w]]);
        const m = foot ? suit.boots : suit.mitts;
        if (!m) continue;
        if (!suit.split) p.box(end, m, [0, -d + (foot ? .048 : -.025), foot ? -.056 : -.008],
          [1.91 * w, foot ? .096 : .105, foot ? .241 : .103], near ? .042 : .015);
        else for (const half of sides) p.box(end, m, [w * .451 * half, -d + (foot ? .041 : -.032), foot ? -.088 : -.008],
          [.85 * w, .083, foot ? .164 : .089], near ? .025 : 0);
      }
    } else {
      glove(p, sleeve, s, trim);
      const own = flatBoots || !!iron, shoe = own ? root + 'boot' + tail : shin;
      if (own) p.node(shoe, [0, -SHIN, 0]);
      boot(p, shoe, clothes, passenger, iron);
    }
  }
}

/** The pacenotes, pinned to the back of whoever steers, for whoever sits behind. In the frame of the coat, so they go where it goes. */
export function notes(p: Press, name: string) {
  const z = .163, near = !p.lod;
  p.box(name, 'wool', [0, .315, z], [.178, .242, .003]); if (p.lod === 2) return;
  for (let i = 0; i < (near ? 6 : 3); i++) {
    const y = near ? .404 - .034 * i : .39 - .07 * i, h = near ? .013 : .03, wide = [.07, .046, .082, .06, .035, .07][i];
    p.box(name, i % 3 === 1 ? 'scarlet' : 'kid', [-.052, y, z + .002], [near ? .022 : .03, h, .002]); p.box(name, 'kid', [-.022 + wide / 2, y, z + .002], [wide, h * .62, .002]);
  }
  if (near) for (const s of sides) for (const y of [.422, .208]) p.tube(name, 'mustard', [s * .078, y, z], [s * .078, y, z + .009], .0075, 8, true);
}
export function crew(p: Press, prefix: string, clothes: Clothes = 'rally', options: Outfit = {}) {
  const root = 'crew_' + prefix + '_', passenger = !!options.passenger;
  if (options.helmet && !options.cloth) helmet(p, root + 'head', options.helmet, passenger, options.stripe);
  else hood(p, root + 'head', clothes, options);
  if (clothes === 'chef') toque(p, root + 'head', !!options.helmet && !options.cloth);
  if (options.headOnly) return;
  const coat = options.cloth ? options.cloth.coat : clothes === 'tweed' ? 'tweed' : clothes === 'gown' ? passenger ? 'scarlet' : 'sky' : clothes === 'wax' ? passenger ? 'mustard' : 'wax' :
    clothes === 'chef' ? 'wool' : clothes === 'cross' ? 'sky' : 'serge';
  jacket(p, root + 'chest', clothes, coat, passenger, options.cloth, !!options.helmet && !options.cloth && muffled(options.helmet));
  limbs(p, root, clothes, coat, passenger, options.flatBoots, options.cloth, options.iron);
  if (options.helmet && !options.cloth) muffler(p, root, options.helmet, passenger, !!options.tails);
  // Give the undriven GLB a pose too. Its rest heights are what the dirt and snow go by.
  const figure = new Figure(prefix, !!options.iron);
  if (clothes === 'cross' || clothes === 'wax' && !passenger) figure.pegs(0, .964, .2);
  else figure.seated(0, .762, .15);
  figure.solve();
  for (const node of p.nodes.values()) {
    const scarf = node.name === root + 'scarf', at = figure.pose(scarf ? root + 'chest' : node.name); if (!at) continue;
    node.translation = at.at; node.rotation = at.q;
    if (scarf) offset(node.translation = [0, 0, 0], at.at, at.q, ...KNOT);
    for (const part of node.parts) if (part.color) for (let i = 0; i < part.color.length; i += 4) {
      part.color[i + 1] = Math.round(255 * max(.08, 1 - node.translation[1] * .74));
    }
  }
}
