/** Eight bottles across. The rear row gets the travelling glint and one note per column. */
import { face, type Body, type BodyKit, type Steps, type V } from '../body.ts';
import { add, tau } from '../kit.ts';
import { gull } from '../gull.ts';

const mint = 'primary', china = 'secondary', green = 'accent', silver = 'metal_bright', steel = 'metal_dark', trim = 'trim';
const foil = ['#e9a114', silver, '#d81e33'], ink = '#073e32', paper = '#fff9de', release = 11.8;

// A tap on the lip, then the short, slightly out-of-tune ring of a full bottle.
// The mixer keeps a buffer per score. Make each score just once.
const tap = (t: number, i: number, gain: number): Steps => {
  const f = 768 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][i] / 12);
  return [[t, .042, f * 2.32, f * 1.7, gain * .43, 'clack'],
    [t, .307, f, f * .995, gain, 'ring'], [t + .004, .116, f * 3.143, f * 3.121, gain * .31, 'ring']];
};
const keys = Array.from({ length: 8 }, (_, i) => i);
// Give the glint two pictures at 60 Hz to swing up before the tap.
const run = (dt: number) => ({ dt, sound: keys.flatMap(i => tap(1 / 30 + i * dt, i, .322 + .013 * i)) });
const round = run(.1), hurry = run(1 / 15);
const turn = (speed: number) => speed > 16 ? hurry : round;
const chime = [0, 4, 2, 7].flatMap((i, j) => tap(.012 * j, i, .35));
const tray: Steps = [[0, .204, 167, 61, .45, 'thump'], [.027, .08, 332, 117, .32, 'clack'],
  ...keys.flatMap(i => tap(.008 * i * i, (i * 5 + 2) % 8, .42 - .023 * i)), ...tap(.756, 4, .197)];
// Each pair of crates gets its bottles back on its own clink, back row first.
const clinks = [.407, .551, .815];
const horn: Steps = [[0, .396, 133, 501, .249, 'whine'], [.097, .372, 421, 1169, .093, 'whine'],
  [.184, .282, 771, 1672, .113, 'noise'], ...tap(clinks[0], 2, .39), ...tap(clinks[1], 2, .42), ...tap(clinks[2], 7, .73)];

// A folded strip round a metal crown. Three little prints serve the whole round.
function crimp(k: BodyKit, foot: V, cap: string) {
  const tin = cap === silver, gold = cap === foil[0];
  const shadow = tin ? '#78898a' : gold ? '#ad6612' : '#a50825';
  const edge = tin ? '#f4fcff' : gold ? '#ffdf66' : '#ff624d';
  const fold = (h: number, r: number) => Array.from({ length: 9 }, (_, i) => {
    const a = tau * i / 8;
    return add(foot, [r * Math.sin(a), h, r * Math.cos(a)]);
  });
  k.drape([fold(.792, .095), fold(.711, .109)], [.642, .084], tin ? '#c3cdd2' : cap, p => {
    for (let j = 0; j < 32; j++) {
      const u = 100 * j / 32, t = (j * 11) % 7;
      p.box(shadow, u, 26 + 3 * t, .93, 74);
      p.box(edge, u + 1, 4, 1.07, 71 + 3 * t);
    }
    p.box(edge, 0, 3, 100, 13);
    p.box(shadow, 0, 92, 100, 8);
  });
}

// All dimensions are from the base of the bottle. The inside of the turned foot stays
// just off the centre line so the profile can go all the way round without a pole.
function bottle(k: BodyKit, foot: V, cap: string) {
  const p = (h: number) => add(foot, [0, h, 0]), n = k.pick(10, 6, 4);
  if (k.lod === 2) {
    k.tube('helmet', foot, p(.46), .159, .159, 4);
    k.tube('helmet', p(.46), p(.742), .159, .079, 4);
  } else {
    k.rotate(foot, [0, 0, tau / 4], () => k.dark(1.38, () =>
      k.lathe('helmet', foot, k.lod ? [[0, .006], [0, .155], [.432, .155], [.612, .086], [.752, .081], [.752, .004]]
        : [[.024, .006], [0, .128], [.028, .155], [.402, .156], [.469, .149], [.585, .092],
          [.655, .078], [.655, .024], [.646, .003]], n)));
    if (!k.lod) {
      k.tube('glass', p(.591), p(.742), .094, .088, n);
      crimp(k, foot, cap);
      k.tube('#ffffff', add(p(.259), [.096, 0, .122]), add(p(.465), [.093, 0, .118]), .008, .003, 4);
    }
  }
  k.tube(cap, p(.718), p(.799), .106, .091, k.pick(8, 6, 4));
}

function crate(k: BodyKit, x: number, y: number, z: number) {
  const p = (a: number, h: number, b: number): V => [x + a, y + h, z + b];
  k.box(green, p(0, -.029, 0), [1.462, .081, .77]);
  for (const h of k.lod === 2 ? [.209] : [.08, .308]) {
    const w = h < .2 ? .044 : .033;
    k.both(s => {
      k.box(silver, p(0, h, s * .372), [1.457, w, .033]);
      k.box(silver, p(s * .719, h, 0), [.029, w, .768]);
    });
  }
  k.both(s => {
    if (k.lod === 2) {
      k.tube(silver, p(s * .716, 0, 0), p(s * .716, .213, 0), .028, .028, 3);
      return;
    }
    for (let j = -2; j <= 2; j++)
      k.tube(silver, p(j * .357, 0, s * .371), p(j * .357, .316, s * .371), .017, .017, k.lod ? 4 : 6);
    k.box(silver, p(s * .716, .144, 0), [.031, .33, .021]);
    if (!k.lod) {
      for (let j = -1; j <= 1; j++) k.box(steel, p(j * .351, .246, s * .186), [.012, .023, .37]);
      k.path(silver, [p(s * .716, .29, -.172), p(s * .716, .408, -.133),
        p(s * .716, .408, .133), p(s * .716, .29, .172)], .021, 6);
    }
  });
}

function goods(k: BodyKit) {
  for (let row = 0; row < 3; row++) {
    const y = 2.655 + (2 - row) * .192, z = 1.093 + row * .814;
    const root: V = [0, y, z], key = 'rack' + row, lift = 'milk' + row;
    k.spring(key, root, { hz: 3.3 + .5 * row, damping: .19, limit: .035, force: [0, .033, -.047], rear: .021 }, () => {
      crate(k, -.753, y, z);
      if (row !== 2) crate(k, .753, y, z);
    });
    // The back corner comes away. Separate pins let all eight bottles roll clear.
    if (row === 2) {
      const pin: V = [.753, y, z];
      k.spring('basket', add(pin, [0, .156, 0]), { parent: key, lose: release, roll: .38, toss: [5.783, 1.39, 2.88], off: tray },
        () => crate(k, ...pin));
    }
    const point = (i: number): V => [(i % 8 - 3.5) * .348 + (i % 8 < 4 ? -.057 : .057), y, z + (i < 8 ? -.177 : .177)];
    const loose = (i: number) => row === 2 && i % 8 >= 4;
    const fill = (i: number) => bottle(k, point(i), foil[(i + row) % 3]);
    const delay = .023;
    k.spring(lift, root, { parent: key, hz: 4.53, damping: .25, hop: [0, .661 - .099 * row, 0], delay,
      duration: clinks[2 - row] - delay, limit: .027, force: [.01, .019, -.028] }, () => {
      for (let j = 0; j < 16; j++) if (!loose(j)) fill(j);
    });
    if (row === 2) for (let j = 0; j < 16; j++) {
      const foot = point(j), name = 'pint' + j;
      if (loose(j)) k.spring(name, add(foot, [0, .394, 0]), { parent: lift, lose: release, roll: .157, lay: (j % 2 ? 1 : -1) * tau / 4,
        toss: [1.04 + (j % 4) * .81, 2.57 + .38 * ((j * 3) % 5), 3.29 + (j > 7 ? 2.17 : 0) + .37 * (j % 4)] }, () => fill(j));
      if (j >= 8) {
        const column = j - 8, pivot = add(foot, [0, .181, 0]);
        k.spring('glint' + column, pivot, { parent: loose(j) ? name : lift,
          hz: 8.9, damping: .63, limit: .354, low: 0,
          move: m => {
            // Once the first cap rings, hold its tempo for the rest of the row.
            if (m.bend < 1.3) {
              const beat = Math.floor(m.bend / turn(m.bendSpeed).dt + .00001);
              return beat === column ? .354 : 0;
            }
            const phase = m.horn ? m.horn * 10 : (m.time * 4 + Math.abs(m.spin) * .224) % 17;
            return Math.abs(phase - column - 1) < .84 ? .354 : 0;
          } }, () => k.rotate(pivot, [-.344, 0, 0], () => {
          const shine = add(foot, [0, .424, .158]);
          if (k.lod === 2) k.tube('lamp_drive', shine, add(foot, [0, .52, .129]), .036, .006, 3);
          else for (const end of [[0, .319, .149], [0, .549, .115], [-.083, .424, .129], [.083, .424, .129]] as V[]) {
            k.tube('lamp_drive', shine, add(foot, end), .029, .002, 4);
          }
        }));
      }
    }
  }
  gull(k, [-.927, 3.456, 2.898], p => {
    k.path('#e44138', [p, add(p, [0, 0, -.132]), [-.927, 3.436, 2.544]], .012, 6);
  }, { parent: 'milk2' });
}

// The rear right crate hides the driver's break. A cut of the same woven check goes
// round the flask, with the seam against the rack. One empty china cup.
function tea(k: BodyKit) {
  k.reveal('basket', () => {
    const n = k.pick(17, 10, 6), x = .536, z = 2.692;
    const p = (h: number): V => [x, h, z];
    k.box(silver, [.754, 2.622, 2.722], [1.344, .061, .649], .027);
    k.tube(steel, p(2.642), p(3.223), .16, .16, n);
    const row = (h: number): V[] => Array.from({ length: n + 1 }, (_, i) => {
      const a = tau * (i / n - .5);
      return [x + Math.sin(a) * .161, h, z + Math.cos(a) * .161];
    });
    k.drape([row(3.182), row(2.711)], [.883, .476], '#bd1d2c', pen => {
      for (let j = 0; j < 4; j++) {
        const b = j * 25;
        pen.box('#12463c', b + 3, 0, 12, 100);
        pen.box('#70132a', 0, b + 2, 100, 10);
        for (let l = 0; l < 4; l++) pen.box('#072727', b + 3, l * 25 + 2, 12, 10);
        for (const i of [0, 2]) pen.box(paper, b + 18 + i, 0, 1, 100);
        pen.box('#f3bf64', 0, b + 19, 100, 2);
      }
    });
    for (const h of [2.654, 3.175]) k.tube(silver, p(h), p(h + .062), .169, .169, n);
    k.tube(trim, p(3.234), p(3.276), .111, .101, n);
    const cup: V = [1.032, 2.647, 2.823];
    if (k.lod === 2) {
      k.tube('helmet', cup, add(cup, [0, .247, 0]), .123, .15, n);
      return;
    }
    k.rotate(cup, [0, 0, tau / 4], () => k.dark(1.38, () => k.lathe('helmet', cup,
      [[0, .005], [0, .119], [.071, .144], [.247, .151], [.247, .124], [.043, .109], [.043, .005]], n)));
    k.hoop('helmet', 'z', add(cup, [.181, .143, 0]), .077, .024, n);
    k.hoop(green, 'y', add(cup, [0, .213, 0]), .15, .011, n);
  });
}

function lightbox(k: BodyKit) {
  k.box(silver, [0, 3.72, -1.927], [2.361, .379, .599], .097);
  k.box(green, [0, 3.721, -2.2], [2.285, .345, .087], .029);
  const words = 'FULL FAT';
  k.words('front', [0, 3.721, -2.249], [1.949, .263], words, '#c4cdc0', ink);
  // A second opal face comes in front of the unlit one. Two brief dips at start-up.
  k.spring('lamp', [2.397, 3.721, -2.26], { axis: [0, 1, 0], low: 0, limit: .016, hz: 9, damping: .84,
    move: m => (m.horn > .046 && m.horn < .205 || m.horn > .45 && m.horn < .629
      || m.throttle > .7 && m.time % 3.4 < .146) ? .016 : 0 }, () => {
    k.words('front', [0, 3.721, -2.262], [1.949, .263], words, paper, ink);
    k.both(s => {
      k.box('lamp_drive', [0, 3.721 + s * .14, -2.262], [2, .019, .009]);
      k.box('lamp_drive', [s * .989, 3.721, -2.262], [.028, .284, .009]);
    });
  });
  if (k.lod < 2) k.both(s => {
    for (const d of [-.065, .065]) {
      k.tube(silver, [s * 1.072, 3.719 + d, -2.231], [s * 1.072, 3.719 + d, -2.255], .066, .061, 9);
      k.tube('lamp_drive', [s * 1.072, 3.719 + d, -2.255], [s * 1.072, 3.719 + d, -2.269], .052, .046, 9);
    }
  });
}

// A slatted dairy crate across the front apron, right down to the hand holes.
function apron(k: BodyKit) {
  const n = k.pick(20, 11, 6);
  k.box(green, [0, 2.31, -2.361], [1.369, .55, .085], .034);
  for (let i = 0; i < 4; i++) k.box(china, [0, 2.119 + i * .127, -2.417], [1.304, i === 3 ? .123 : .078, .039], k.lod ? 0 : .01);
  if (k.lod < 2) k.box(ink, [0, 2.501, -2.437], [.442, .066, .016], .007);
  k.box(silver, [0, 1.982, -2.53], [2.621, .157, .255], .055);
  k.both(s => {
    const x = s * .947;
    k.box(china, [s * .566, 2.312, -2.448], [.091, .527, .041], k.lod ? 0 : .017);
    k.box(green, [x, 2.344, -2.328], [.456, .47, .139], k.lod ? 0 : .061);
    k.tube(silver, [x, 2.359, -2.324], [x, 2.359, -2.439], .201, .19, n);
    k.tube('lamp_head', [x, 2.359, -2.436], [x, 2.359, -2.499], .164, .148, n);
    if (k.lod < 2) {
      k.tube('lamp_indicator', [s * 1.203, 2.344, -2.188], [s * 1.203, 2.344, -2.296], .066, .06, 10);
      k.box(trim, [s * .83, 1.989, -2.564], [.142, .243, .233], k.lod ? 0 : .046);
      k.box(silver, [s * .833, 2.021, -2.432], [.136, .091, .287]);
      for (let j = 0; j < 4; j++) k.bolt([s * .566, 2.119 + j * .127, -2.468], [0, 0, -1]);
    }
  });
}

function cab(k: BodyKit) {
  const far = k.lod === 2;
  k.box(mint, [0, 2.287, .103], [2.466, .094, 4.776], .023);
  k.loft(mint, [[-2.358, 1.813, 2.577, 1.028, .083], [-2.208, 1.941, 2.624, 1.256, .128],
    [-1.08, 1.968, 2.647, 1.256, .066], [-.687, 2.172, 2.611, 1.209, .049]]);
  k.box(china, [0, 3.468, -.836], [2.646, .144, 2.986], .043);
  if (k.lod < 2) {
    for (let j = -3; j <= 3; j++) k.box(china, [j * .282, 3.535, -.554], [.061, .048, 1.943], k.lod ? 0 : .019);
    k.box(green, [0, 3.408, -2.331], [2.57, .035, .037]);
    k.box(trim, [0, 2.674, -2.224], [2.39, .024, .037]);
    k.box('interior', [0, 2.64, -1.401], [2.281, .022, 1.207]);
  }
  k.box(mint, [0, 2.508, .574], [2.419, .47, .124]);
  k.box('glass', [0, 3.072, .574], [2.289, .705, .024]);
  k.box('glass', [0, 3.019, -2.218], [2.38, .826, .026]);
  k.box(china, [0, 2.621, -2.226], [2.461, .085, .119], .025);
  k.both(s => {
    const x = 1.215 * s;
    k.path(china, [[x, 2.516, -2.221], [x, 3.456, -2.221], [x, 3.456, .534], [x, 2.517, .534]], .073);
    k.box(china, [x, 2.981, -.847], [.082, .979, .091]);
    k.box('glass', [x, 3.021, -1.533], [.021, .79, 1.326]);
    k.box(mint, [x, 2.316, -.076], [.163, .659, 1.574]);
    k.box(mint, [x, 1.894, -.054], [.203, .439, 1.23]);
    k.box(silver, [x, 1.723, -.054], [.428, .086, 1.273]);
    k.box(mint, [s * 1.121, 2.335, -.772], [.302, .546, .256]);
    k.box(china, [s * 1.262, 2.64, -.783], [.104, .086, 2.812]);
    k.number(face(s), [s * 1.303, 2.379, -.041], .481);
    if (!far) {
      for (const z of [-.739, .531]) {
        k.box(green, [s * 1.296, 2.319, z], [.022, .636, .023]);
        k.box(silver, [s * 1.277, 3.025, z], [.023, .778, .023]);
      }
      k.box(silver, [s * 1.326, 2.507, .366], [.071, .048, .181], .018);
      // A grab rail just inside the opening.
      k.path(silver, [[x, 2.702, -.847], [x, 2.752, -.757], [x, 3.18, -.757], [x, 3.23, -.847]], .022, 6);
      k.box(trim, [s * 1.32, 1.771, -.046], [.18, .023, 1.044]);
      const hub: V = [s * .239, 2.676, -2.256];
      k.tube(silver, hub, [s * .55, 2.727, -2.255], .015, .011);
      k.box(trim, [s * .62, 2.726, -2.258], [.788, .024, .028]);
      k.bolt(hub, [0, 0, -1], .025);
      k.box(green, [s * 1.227, 3.39, -.743], [.128, .037, 2.932]);
      if (!k.lod) for (let j = -3; j <= 3; j++) k.box(silver, [s * 1.326, 1.781, j * .139], [.138, .018, .025]);
    }
    // Both mirrors nod, giving a little away before the back wheels have come round.
    const pin: V = [s * 1.203, 2.727, -2.156];
    k.spring('mirror' + s, pin, { axis: [1, .59 * s, 0], rear: s * .18, force: [s * .096, .19, -.13], flutter: .026, hz: 4.7, limit: .269 }, () => {
      const x = s * 1.51;
      k.path(silver, [pin, [x, 2.739, -2.156], [x, 3.064, -2.108]], .026);
      k.box(china, [x, 3.049, -2.139], [.227, .399, .092], k.lod ? 0 : .039);
      k.box('mirror', [x, 3.049, -2.088], [.189, .364, .031], k.lod ? 0 : .012);
    });
  });
}

function arches(k: BodyKit, s: number) {
  const x = s * 1.163;
  for (const axle of [-1.86, 1.86]) {
    const front = axle < 0, n = k.pick(11, 8, 5);
    const points: V[] = Array.from({ length: n }, (_, j) => {
      const z = axle + (front ? -.721 : -.841) + 1.644 * j / (n - 1);
      return [s * (front ? 1.362 : 1.526), k.arch(z, 1.491) + k.pick(.066, .079, .139), z];
    });
    if (!front) points.push([s * 1.526, points[n - 1][1] - .063, 2.843]);
    if (k.lod) k.rail(mint, points.map(([a, y, z]) => {
      const w = Math.abs(a - x);
      return [[x + w, y, z], [x + w, y + .086, z], [x - w, y + .086, z], [x - w, y, z]];
    }));
    else k.loft(mint, points.map(([a, y, z]) => [z, y, y + .086, Math.abs(a - x), .03, x]), 1);
    if (k.lod < 2) {
      k.path(silver, points.map(v => add(v, [0, .048, 0])), .023, k.lod ? 4 : 7);
      for (const j of [2, n - 3]) {
        const [, y, z] = points[j];
        k.tube(steel, [s * .878, 2.271, z], [x, y + .039, z], .034);
      }
    }
    if (!front) {
      const [, y, z] = points[n];
      k.box(trim, [x, y - .116, z], [.694, .342, .031]);
      if (k.lod < 2) k.box(silver, [x, y + .053, z], [.709, .062, .051]);
      if (!k.lod) for (const u of [-1, 1]) k.bolt([x + u * .27, y + .053, z + .024], [0, 0, 1], .014);
    }
  }
}

function bed(k: BodyKit) {
  k.box(mint, [0, 2.316, 1.872], [3.028, .548, 2.519], .042);
  k.both(s => {
    if (k.lod < 2) {
      // Fluted ends on the two steps, with a tubular stay to the lower corner.
      for (let j = 0; j < 2; j++) {
        const y = j ? 2.721 : 2.802, z = 1.093 + .814 * j;
        k.box(silver, [s * 1.456, y, z], [.022, j ? .149 : .336, .658]);
        for (let u = -2; u <= 2; u++) k.box(green, [s * 1.469, y, z + u * .119], [.019, j ? .103 : .283, .053]);
      }
      k.path(silver, [[s * 1.497, 2.583, .742], [s * 1.497, 2.937, .742],
        [s * 1.497, 2.937, 1.207], [s * 1.497, 2.574, 2.336]], .025);
    }
    k.box(green, [.752 * s, 2.777, 1.093], [1.396, .401, .746]);
    k.box(green, [.752 * s, 2.687, 1.907], [1.396, .22, .746]);
    arches(k, s);
    k.box(ink, [s * 1.512, 2.345, 1.865], [.083, .517, 2.674], k.lod ? 0 : .024);
    k.words(face(s), [s * 1.557, 2.345, 1.865], [2.615, .475], 'FULL FAT', ink, paper);
    for (let i = 0; i < foil.length; i++) {
      k.box(foil[i], [s * 1.521, 2.078 - i * .024, 1.871], [.031, .024, 2.457]);
      if (k.lod < 2) k.box(foil[i], [s * 1.257, 2.147 - i * .032, -1.525], [.013, .029, 1.341]);
      if (k.lod < 2) k.box(foil[i], [s * 1.326, 1.946 - i * .031, -.046], [.02, .028, 1.21]);
    }
    k.box(steel, [s * 1.271, 2.37, 3.126], [.374, .276, .064], .027);
    k.box('lamp_tail', [s * 1.271, 2.318, 3.164], [.286, .083, .029]);
    k.box('lamp_brake', [s * 1.271, 2.425, 3.164], [.286, .083, .029]);
    if (k.lod < 2) {
      k.box('lamp_indicator', [s * 1.426, 2.37, 3.168], [.048, .182, .034]);
      k.box('lamp_reverse', [s * 1.134, 2.318, 3.168], [.048, .088, .034]);
    }
  });
  k.box(silver, [0, 2.106, 3.135], [2.901, .119, .189], .034);
  if (k.lod < 2) {
    k.box(green, [0, 2.376, 3.132], [1.926, .278, .054], .021);
    for (let i = -5; i <= 5; i++) k.box(mint, [i * .166, 2.376, 3.166], [.116, .239, .035], k.lod ? 0 : .016);
  }
}

export default {
  id: 'fullfat', name: 'Full Fat', frames: ['stilts'], engine: 'hum',
  line: 'Out before dawn, wakes nobody, and leaves two pints and three flat cars on the step.',
  paint: ['#54d6b4', '#fff9ea', '#0a624f'],
  horn, bend: speed => turn(speed).sound, landing: speed => speed >= 8.5 ? tray : chime,
  draw(k) {
    cab(k); apron(k); lightbox(k); bed(k); goods(k); tea(k);
  },
} satisfies Body;
