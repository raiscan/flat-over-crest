/** The hinge line at the back leaves daylight through to the windscreen. The full set goes round two horseshoes.
 * Every tooth sits on its own little brass token. A knock above the threshold takes the next one in a fixed order. */
import type { Body, BodyKit, Steps, V } from '../body.ts';
import { gull } from '../gull.ts';

const shell = 'primary', ivory = 'secondary', brass = 'accent', silver = 'metal_bright', trim = 'trim', rose = '#962b4c';
const click: Steps = [[0, .086, 1470, 263, .39, 'clack'], [.013, .064, 683, 117, .22, 'thump']];
const plink: Steps = [[0, .18, 1804, 1276, .42, 'ring'], [0, .052, 1644, 744, .32, 'clack']];
// X and Z, length along the gum, angle of its tangent, depth, height. Reflect in the gap at the front.
const row = [
  [.208, -2.303, .396, -.039, .183, .216], [.611, -2.214, .38, -.414, .181, .23],
  [.946, -1.951, .438, -.956, .193, .27], [1.096, -1.482, .547, -1.43, .204, .333],
  [1.128, -.892, .593, -1.56, .238, .365], [1.124, -.244, .634, -1.615, .255, .321],
  [1.063, .444, .698, -1.672, .269, .29],
];
function gum(i: number, upper: boolean) { return upper ? 3.427 - Math.max(0, i - 1.35) * .059 : 2.218 + i * .009; }
const seat = (i: number, s: number, upper: boolean): V => [s * row[i][0], gum(i, upper), row[i][1]];

function bite(k: BodyKit, upper: boolean) {
  const sign = upper ? -1 : 1, near = k.lod === 0, far = k.lod === 2;
  const ridge = (offset: number): V[] => {
    const points: V[] = [];
    for (const s of [-1, 1]) {
      const leg = row.map((_, i) => {
        const p = seat(i, s, upper); p[1] += offset; return p;
      });
      leg.push([.968 * s, upper ? 2.894 + offset : 2.398 + offset, 1.572]);
      points.push(...(s < 0 ? leg.reverse() : leg));
    }
    return points;
  };
  function mouth() {
    k.path(shell, ridge(0), upper ? .209 : .169, k.pick(15, 9, 6));
    if (!far) {
      k.path(rose, ridge(upper ? .077 : -.051), upper ? .158 : .12, near ? 10 : 6);
      k.path(shell, ridge(upper ? .128 : -.084), upper ? .131 : .092, near ? 9 : 6);
    }
    k.both(s => {
      k.tube(rose, [s * .963, upper ? 2.883 : 2.402, 1.526], [s * .961, 2.711, 1.683], .205, .224, k.pick(14, 9, 5));
      if (!far) k.box(shell, [s * 1.137, upper ? 3.152 : 2.253, -.11], [.106, .144, 2.144], .027);
    });
  }
  if (upper) {
    k.spring('hinge', [0, 2.711, 1.683], {
      low: -.016, limit: .144, force: [0, -.037, -.018], throttle: .011, stop: click, damping: .19, hz: 5.8,
      move: m => m.horn ? (.041 + .097 * Math.cos(29 * m.horn)) * Math.sin(Math.PI * m.horn) : 0,
    }, mouth);
  } else mouth();
  k.both(s => {
    for (let i = 0; i < row.length; i++) {
      const [x, z, width, angle, depth, height] = row[i], y = gum(i, upper) + sign * (upper ? .148 : .119);
      const root: V = [s * x, y, z], n = (upper ? 14 : 0) + (s > 0 ? 7 : 0) + i;
      const metal = upper && s > 0 && i === 1, key = 'tooth' + n, mat = metal ? brass : ivory;
      // The front teeth are broad and almost flat. The back ones have a crown and two round shoulders.
      k.spring(key, root, { parent: upper ? 'hinge' : undefined, lose: 5.4, hit: 1 + (n * 11 + 10) % 28,
        toss: [s * (1.86 + i * .19), 2.25 + (i % 3) * .38, .773 + i * .34], off: plink }, () => {
        k.rotate(root, [-Math.PI * .5 * sign, s * angle, 0], () => {
          const w = width * .489, b = depth * .69;
          if (far) k.box(mat, [s * x, y, z + height * .46], [w * 2, b * 2, height]);
          else k.loft(mat, [
            [z - .054, y - b * .49, y + b * .49, w * .6, .061, s * x],
            [z + .064, y - b, y + b, w * .956, b * .61, s * x],
            [z + height * .77, y - b * .91, y + b * .95, w, b * .75, s * x],
            [z + height * .96, y - b * .757, y + b * .763, w * .901, b * .75, s * x],
            [z + height, y - b * .54, y + b * .55, w * .76, b * .48, s * x],
          ], near ? 3 : 1);
        });
      });
      k.reveal(key, () => k.rotate(root, [0, s * angle, 0], () => {
        const r = Math.min(.146, height * .466), v = y + sign * (height * .418 + .02);
        k.tube(brass, [s * x, v, z + .018], [s * x, v, z - .027], r, r, k.pick(20, 11, 6));
        if (!far) {
          k.tube('#b06d15', [s * x, v, z - .024], [s * x, v, z - .029], r * .82, r * .81, near ? 14 : 8);
          k.box(brass, [s * x, v, z - .034], [.035, r * .947, .012]);
          if (near) k.box(brass, [s * x, v - r * .46, z - .034], [r * .514, .021, .012]);
        }
      }));
    }
  });
}

function key(k: BodyKit) {
  const hub: V = [0, 2.858, 2.533], p: V = [0, 2.858, 2.924];
  k.tube(trim, [0, hub[1], 2.142], hub, .19, .16, 14);
  k.spring('socket', hub, { rear: .27, hz: 4, damping: .38, axis: [0, 1, 0], limit: .31 }, () => {
    k.tube(silver, hub, p, .095, .102);
    k.tube(brass, hub, [0, hub[1], hub[2] + .09], .186, .19, k.pick(17, 11, 7));
  });
  k.spring('key', p, { parent: 'socket', spin: -.16, axis: [0, 0, 1], horn: .81 }, () => {
    k.box(brass, p, [.519, .181, .123], .052);
    k.both(s => {
      k.hoop(brass, 'z', [s * .534, p[1], p[2]], .392, .094, k.pick(31, 19, 10));
      if (!k.lod) k.hoop('#b06d15', 'z', [s * .534, p[1], p[2] + .078], .382, .017, 29);
    });
    k.tube(silver, p, [0, p[1], p[2] + .09], .135, .108, k.pick(12, 8, 6));
    k.box(trim, [0, p[1], p[2] + .094], [.117, .029, .014]);
  });
}

function fittings(k: BodyKit) {
  const near = k.lod === 0, far = k.lod === 2;
  k.both(s => {
    const x = s * .961;
    k.tube(shell, [0, 2.246, 2.164], [x, 2.254, 1.627], .207, .194, k.pick(15, 10, 5));
    k.tube('metal_dark', [x, 2.711, 1.683], [s * 1.265, 2.711, 1.683], .261, .261, k.pick(20, 12, 6));
    k.tube(brass, [1.251 * s, 2.711, 1.683], [s * 1.307, 2.711, 1.683], .218, .208, k.pick(19, 10, 6));
    k.number(s < 0 ? 'left' : 'right', [s * 1.312, 2.711, 1.683], .267, brass);
    k.tube(silver, [s * .765, 2.173, 1.816], [s * .078, 2.866, 2.32], .076, .067);
    k.words(s < 0 ? 'left' : 'right', [1.352 * s, 2.249, -.036], [2.794, .24],
      s < 0 ? 'NOW TAKING NEW PATIENTS (FROM 2041)' : 'BRUSHES TWICE A YEAR', shell, ivory);
    k.tube('lamp_head', [s * .728, 2.214, -2.353], [s * .728, 2.214, -2.456], .098, .092, k.pick(17, 9, 6));
    k.box('lamp_tail', [s * .663, 2.185, 2.519], [.273, .081, .122], .025);
    k.box('lamp_brake', [s * .663, 2.273, 2.519], [.273, .082, .122], .025);
    if (!far) {
      k.box('lamp_reverse', [s * .512, 2.203, 2.517], [.061, .113, .113]);
      k.box('lamp_indicator', [s * .812, 2.227, 2.517], [.048, .161, .127]);
    }
    const clasp = () => {
      const a: V[] = [];
      for (let j = 0; j < 4; j++) {
        const [x, z, , yaw] = row[j], p: V = [s * (x - Math.sin(yaw) * .238), 2.205 + j * .016, z - Math.cos(yaw) * .241];
        a.push(p);
        if (!far) k.rotate(p, [0, s * yaw, 0], () => {
          k.box(silver, p, [.147, .158, .075], near ? .022 : 0);
          k.box('metal_dark', [p[0], p[1], p[2] - .043], [.099, .091, .031]);
        });
      }
      for (const y of (far ? [0] : [-.032, .032])) k.path(silver, [[0, 2.204 + y, -2.58], ...a.map(([x, h, z]): V => [x, h + y, z - .048])], .023, near ? 7 : 4);
    };
    if (s < 0) k.spring('wire', [-.202, 2.205, -2.538], { hang: 6.3, limit: .27, low: 0, axis: [0, -1, 0], stop: click }, clasp);
    else clasp();
  });
  k.box(rose, [0, 2.211, 2.393], [1.82, .276, .308], .082);
  k.plate('back', [0, 2.203, 2.555], 'OPEN W1D', .724);
  k.spring('brush', [-1.054, 2.612, 1.91], { wind: .197, flutter: .082, force: [.144, .143, -.27], hz: 3.3, limit: .37, lose: 19, toss: [-2, 1.6, 3] }, () => {
    k.tube('#38b6ae', [-1.054, 2.582, 1.91], [-1.09, 3.604, 2.052], .071, .04);
    k.box('#38b6ae', [-1.09, 3.694, 2.05], [.089, .35, .121], .039);
    for (let i = 0; i < k.pick(7, 4, 2); i++) {
      const y = 3.56 + .285 * i / k.pick(6, 3, 1);
      k.box(i % 3 === 1 ? '#6bdcbb' : ivory, [-1.2, y, 2.05], [.18, .039, .106]);
    }
  });
  gull(k, [.998, 3.218, 1.012], b => k.tube(ivory, b, [b[0], b[1] - .103, b[2]], .04, .024, 7), { parent: 'hinge' });
}

export default {
  id: 'overbite', name: 'Overbite', line: 'The gold one has been wobbly since Tuesday.', frames: ['pogo'],
  paint: ['#ef4e80', '#fffadf', '#f6ad22'],
  horn: [[0, .108, 422, 97, .61, 'thump'], [.079, .091, 1463, 394, .5, 'clack'],
    [.163, .083, 1224, 213, .46, 'clack'], [.234, .082, 1470, 383, .46, 'clack'],
    [.321, .127, 769, 174, .41, 'clack'], [.703, .136, 1925, 286, .78, 'clack'], [.728, .158, 195, 61, .56, 'thump']],
  draw(k) { k.deck(rose, 1.842, false); bite(k, false); bite(k, true); key(k); fittings(k); },
} satisfies Body;
