/** The last coach of the day. The locomotive is held on with parcel tape. */
import type { Body, BodyKit, V } from '../body.ts';
import { face } from '../body.ts';
import { gull } from '../gull.ts';

const red = '#851c35', cream = '#ffe9bf', line = 'accent', nickel = 'metal_bright', ink = 'trim';
const card = '#bf8750', kraft = '#884722', wool = '#fff8dc';
const belly = 1.898, stackX = 1.047, stackZ = -3.285;
const pitch = .81, first = -1.218;

const ivory = '#fff0cf', port = '#761930', black = '#271c1c';

function lettering(k: BodyKit, s: number) {
  const left = s < 0, w = left ? 3.787 : 2.748, x = 1.175 * s, y = 2.366, z = 1.091;
  k.box(nickel, [x, y, z], [.048, .273, w + .069], k.lod ? 0 : .019);
  k.sign(face(s), [x + s * .029, y, z], [w, .244], ivory, p => {
    p.box(port, .4, 5, 99.2, 90);
    p.text(ivory, left ? 'WE ARE SORRY FOR ANY EXCITEMENT.' : 'THIS IS A TRAIN.', 2.3, 21, 95.4, 58, .101, 1.76);
  });
  k.number(face(s), [s * 1.216, 2.356, first], .342);
}

const third = 2 * Math.PI / 3;
function destination(k: BodyKit, rear = false) {
  const s = rear ? 1 : -1, y = rear ? 3.371 : 3.381, z = rear ? 3.641 : -2.172, pin: V = [0, y, z];
  k.box(cream, [0, y, z - s * .122], [1.793, .415, .356], .096);
  k.box(ink, pin, [1.662, .338, .148], .046);
  if (k.lod !== 2) for (const t of [-1, 1]) {
    k.box(nickel, [0, y + t * .139, z + s * .084], [1.602, .034, .063]);
    k.box(nickel, [.777 * t, y, z + s * .084], [.049, .288, .068]);
  }
  // Two ends of the same roll. A soft landing leaves both blinds where they are.
  k.spring(rear ? 'rearBlind' : 'blind', pin, { limit: third, hz: 5.1, damping: .69,
    move: m => ((m.landings + 1) % 3 - 1) * third }, () => {
    for (const [i, word] of ['ALL STATIONS', 'SOME STATIONS', 'A FIELD'].entries()) {
      k.rotate(pin, [-i * third, 0, 0], () => {
        k.sign(rear ? 'back' : 'front', [0, y, z + s * .088], [1.537, .297], black, p => {
          const start = [6, 4, 22][i];
          p.text(ivory, word, start, 21, 100 - 2 * start, 58, 0, 1.81);
        });
      });
    }
  });
}

function plate(k: BodyKit) {
  k.box(nickel, [0, 2.394, 3.739], [1.244, .273, .06], .017);
  k.sign('back', [0, 2.394, 3.773], [1.193, .232], ivory, p => {
    p.text(black, 'BUS', 5, 21, 41, 59, .038, 1.78);
    p.box('#dbcaa3', 46, 9, 51, 82);
  });
  const tape: V = [.243, 2.404, 3.784];
  k.rotate(tape, [0, 0, .09], () => k.sign('back', tape, [.732, .215], '#d39952', p => {
    p.line('#f8bc6f', 5, [0, 4], [99, 4]);
    p.text(black, 'TRA1N', 6, 21, 88, 58, .139, 1.83);
  }));
}

function saloon(k: BodyKit) {
  if (k.lod === 2) return;
  const near = !k.lod;
  k.box(ink, [0, 2.301, 1.589], [2.071, .13, 3.386], .038);
  k.both(s => {
    const x = .588 * s;
    for (let i = 0; i < 4; i++) {
      const z = .473 + i * pitch, p: V = [x, 2.619, z];
      k.rotate(p, [.14, 0, 0], () => {
        k.dark(.65, () => k.box('primary', p, [.709, .513, .122], near ? .046 : 0));
        k.box('secondary', [x, 2.836, z], [.539, .126, .132], near ? .035 : 0);
        if (!near) return;
        k.path(nickel, [[x - .238, 2.862, z], [x - .209, 2.942, z], [x + .209, 2.942, z], [x + .238, 2.862, z]], .014, 6);
        k.box('primary', [x, 2.434, z - .176], [.701, .121, .391], .036);
      });
      if (near) {
        const a = z - .116;
        k.box(line, [s * 1.052, 2.927, a], [.066, .575, .061]);
        for (const t of [-1, 1]) k.tube(line, [s * 1.049, 2.87, a], [s * 1.049, 2.917 + t * .283, a], .029, .087, 7);
        k.box('secondary', [s * 1.023, 2.876, a], [.071, .056, .087]);
      }
    }
    if (near) k.path(nickel, [[s * .936, 3.281, -.081], [s * .936, 3.052, -.081],
      [s * .936, 3.121, 3.181], [s * .936, 3.297, 3.181]], .014);
  });
}

function entry(k: BodyKit) {
  if (k.lod === 2) return;
  const z = first;
  for (const t of [-1, 1]) {
    const c = z + t * .187;
    k.box(ink, [-1.149, 2.579, c], [.036, 1.054, .369]);
    k.box(red, [-1.171, 2.303, c], [.019, .483, .332]);
    k.box('glass', [-1.184, 2.846, c], [.02, .476, .309]);
    k.box(nickel, [-1.184, 2.597, c - t * .165], [.022, 1.013, .026]);
    if (!k.lod) {
      k.box(cream, [-1.175, 2.577, c], [.019, .064, .336]);
      k.box(nickel, [-1.202, 2.79, c], [.032, .028, .329]);
    }
  }
  k.box(nickel, [-1.211, 1.99, z], [.184, .053, .853], .018);
  k.box(ink, [-1.222, 2.015, z], [.13, .027, .819]);
  k.box(nickel, [1.189, 2.497, z - .196], [.057, .064, .178], .012);
}

function brightwork(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(19, 11, 6);
  k.both(s => {
    const x = s * .827;
    k.tube(nickel, [x, 2.289, -2.092], [x, 2.289, -2.265], .184, .151, n);
    k.tube('lamp_head', [x, 2.289, -2.259], [x, 2.289, -2.299], .125, .102, n);
    k.box(red, [x, 2.411, 3.678], [.292, .456, .136], near ? .052 : 0);
    k.box('lamp_tail', [x, 2.328, 3.747], [.193, .071, .064], near ? .019 : 0);
    k.box('lamp_brake', [x, 2.419, 3.747], [.193, .071, .064], near ? .019 : 0);
    if (far) return;
    k.box('lamp_indicator', [x, 2.509, 3.747], [.193, .074, .061], near ? .014 : 0);
    k.box('lamp_reverse', [x, 2.246, 3.747], [.192, .058, .059], near ? .012 : 0);
    k.box('lamp_indicator', [x, 2.084, -2.224], [.178, .069, .057], .011);
    k.path(nickel, [[s * .948, 3.086, -1.953], [s * 1.243, 3.158, -2.076], [s * 1.372, 3.021, -2.122]], .019);
    k.box(ink, [s * 1.371, 2.944, -2.119], [.176, .245, .067], .028);
    k.box('mirror', [s * 1.371, 2.944, -2.08], [.141, .209, .019], .008);
    k.path(nickel, [[s * .674, 2.596, -2.193], [s * .421, 2.634, -2.165], [s * .142, 2.655, -2.163]], .013, 5);
    k.box(ink, [s * .313, 2.641, -2.159], [.598, .021, .026]);
    if (near) {
      k.box(ink, [s * .662, 2.575, -2.196], [.09, .053, .066], .011);
      k.hoop(nickel, 'z', [x, 2.294, -2.277], .133, .014, 19);
      k.box(nickel, [s * .681, 2.398, 3.739], [.035, .246, .072], .017);
    }
  });
  k.box(nickel, [0, 1.997, -2.164], [2.123, .131, .227], .043);
  k.box(nickel, [0, 2.177, 3.694], [2.17, .113, .244], .046);
  if (!far) {
    k.box(ink, [0, 2.17, 3.793], [1.939, .055, .067]);
    k.box(ink, [0, 1.994, -2.253], [1.897, .062, .063]);
    for (const z of [-.66, 1.933]) {
      k.box(line, [0, 3.627 + .018 * z, z], [.899, .077, .647], .029);
      k.box('secondary', [0, 3.652 + .018 * z, z], [.84, .102, .586], .043);
      if (near) for (let j = -2; j <= 2; j++) k.box(nickel, [0, 3.704 + .018 * z, z + .09 * j], [.648, .025, .031]);
    }
  }
  plate(k);
}

function windows(k: BodyKit, s: number) {
  const far = k.lod === 2, near = !k.lod;
  for (let i = 0; i <= 6; i++) {
    const z = first + pitch * (i - .5), y = 2.894 + .013 * i;
    k.box(cream, [s * 1.068, y, z], [.151, .643, i === 0 || i === 6 ? .135 : .102], near ? .023 : 0);
    if (i === 6) break;
    const c = z + .5 * pitch;
    k.box('glass', [s * 1.096, y, c], [.019, .692, .773]);
    if (far) continue;
    const p: V = [s * 1.119, y, c];
    for (const t of [-1, 1]) {
      k.box(ink, [p[0], y, c + t * .345], [.041, .602, .029]);
      k.box(nickel, [s * 1.138, y, c + t * .352], [.019, .591, .017]);
      k.box(nickel, [s * 1.135, y + t * .281, c], [.037, .035, .692], near ? .009 : 0);
    }
    k.box(nickel, [s * 1.121, y + .131, c], [.055, .024, .677]);
    if (near) k.box(nickel, [s * 1.135, y + .197, c + .059], [.024, .152, .014]);
  }
}

function screen(k: BodyKit, rear = false) {
  const s = rear ? 1 : -1, z = rear ? 3.601 : -2.094, y = rear ? 2.935 : 2.879, near = !k.lod;
  const p: V = [0, y, z];
  k.rotate(p, [-s * .116, 0, 0], () => {
    k.box('glass', p, [1.549, .74, .03]);
    if (k.lod === 2) {
      k.both(a => k.box(cream, [a * .935, y, z - s * .245], [.295, .742, .465]));
      return;
    }
    k.both(a => {
      k.box(cream, [a * .781, y, z], [.105, .788, .104], near ? .036 : 0);
      const corner: V = [a * .933, y, z - s * .117];
      k.rotate(corner, [0, a * s * .76, 0], () => {
        k.box('glass', corner, [.412, .731, .027]);
        k.box(cream, [a * 1.137, y, corner[2]], [.081, .727, .122], near ? .019 : 0);
      });
      k.box(cream, [a * 1.079, y, z - s * .352], [.125, .758, .242], near ? .041 : 0);
      if (k.lod !== 2) k.box(nickel, [a * .733, y, z + s * .033], [.035, .68, .043]);
    });
    if (rear) k.box(cream, [0, y, z], [.076, .718, .096], near ? .02 : 0);
  });
}

const stations = [
  [-2.215, 2.033, 2.501, .765], [-2.173, 1.932, 2.546, .933], [-2.021, 1.866, 2.571, 1.113],
  [-1.619, 1.87, 2.586, 1.157], [-.174, 2.043, 2.622, 1.157], [2.937, 2.065, 2.656, 1.157],
  [3.354, 2.076, 2.675, 1.127], [3.607, 2.129, 2.658, 1.039], [3.717, 2.176, 2.611, .833],
];

// The conductor's punch and the next few tickets stay within reach of the driver.
function tickets(k: BodyKit) {
  if (k.lod) return;
  k.box('wood', [0, 2.567, -1.603], [1.993, .085, .283], .023);
  const x = .408, y = 2.687, z = -1.629;
  k.box(ink, [x, y, z], [.278, .156, .224], .022);
  k.box('metal_dark', [x, y, z + .109], [.254, .127, .042], .011);
  k.tube(nickel, [x - .133, y + .076, z], [x + .115, y + .076, z], .054);
  for (let i = 0; i < 3; i++) k.tube(i === 1 ? '#ffd29f' : ivory, [x - .108 + i * .072, y + .076, z],
    [x - .044 + i * .072, y + .076, z], .059);
  k.box(ink, [x, y + .015, z + .137], [.228, .028, .013]);
  const p: V = [x - .031, y + .016, z + .149];
  k.rotate(p, [-.544, 0, -.184], () => {
    k.box('#ffd29f', [p[0], y - .038, p[2]], [.128, .111, .009]);
    k.box(port, [p[0], y - .033, p[2] + .006], [.121, .016, .006]);
    for (let i = -1; i <= 1; i++) k.box(ink, [p[0] + i * .032, y - .067, p[2] + .006], [.012, .012, .006]);
  });
  k.tube(nickel, [x + .157, y, z], [x + .157, y + .124, z + .076], .014);
  k.oval(redLead, [x + .154, y + .124, z + .076], [.026, .021, .025], 7);
  k.box(nickel, [-.627, 2.615, -1.562], [.421, .012, .133]);
  for (let i = 0; i < 6; i++) k.box(ink, [-.804 + i * .068, 2.624, -1.558], [.022, .016, .105]);
}

function mouldings(k: BodyKit, s: number) {
  if (k.lod === 2) return;
  const x = s * 1.17;
  k.box(nickel, [1.184 * s, 2.354, first], [.059, .262, .368], k.lod ? 0 : .014);
  const strip: V[] = [[s * 1.12, 2.238, -1.982], [x, 2.114, -1.586], [x, 2.091, -.879],
    [x, 2.185, -.089], [x, 2.211, 2.961], [s * 1.15, 2.263, 3.336], [s * 1.072, 2.428, 3.597]];
  k.path(line, strip, .02, k.lod ? 4 : 7);
  if (k.lod) return;
  const lip: V[] = [[s * .912, 3.241, -2.049], [s * 1.137, 3.222, -1.764], [s * 1.158, 3.223, -1.518],
    [s * 1.156, 3.295, 2.999], [s * 1.124, 3.323, 3.277], [s * .925, 3.313, 3.53]];
  k.path(nickel, lip, .016, 6);
  for (const y of [2.363, 2.42, 2.477]) {
    const p: V = [s * 1.163, y, 3.134];
    k.rotate(p, [0, -.078 * s, 0], () => k.box(nickel, p, [.026, .022, .382]));
  }
  for (const z of [.094, 1.717, 2.513]) {
    k.box(ink, [x, 2.192, z], [.032, .029, .116]);
    k.box(nickel, [s * 1.193, 2.196, z], [.018, .011, .091]);
  }
}

function coach(k: BodyKit) {
  const round = k.pick(5, 3, 1), far = k.lod === 2;
  k.box(ink, [0, k.floor + .054, .249], [1.299, .108, 3.079]);
  if (!k.lod) {
    k.box(ink, [0, 2.259, -.766], [1.935, .043, 1.826]);
    for (let i = 0; i < 2; i++) {
      const x = (i ? 1 : -1) * .72;
      k.path(nickel, [[x, 3.5, -.947], [x, 3.576, -.653], [x, 3.644, 2.824], [x, 3.556, 3.319]], .017, 7);
      k.box('wood', [x, 2.362, -.876], [.419, .137, 1.075], .034);
    }
  }
  k.loft(red, (far ? stations.filter((_, j) => j % 2 === 0) : stations).map(([z, lo, , w]) => [z, lo, 2.254, w - .028, .087]), round);
  k.loft(red, [[-2.218, 2.133, 2.54, .77, .139], [-2.14, 2.119, 2.579, 1.032, .137],
    [-1.959, 2.103, 2.589, 1.115, .119], [-1.498, 2.179, 2.557, 1.139, .095]], round);
  k.loft(red, [[3.29, 2.132, 2.67, 1.126, .075], [3.607, 2.15, 2.661, 1.062, .076],
    [3.736, 2.204, 2.627, .836, .126]], round);
  k.loft(cream, [[-2.121, 3.175, 3.395, .793, .096], [-1.948, 3.153, 3.509, 1.027, .163],
    [-1.614, 3.137, 3.555, 1.123, .194], [-.817, 3.151, 3.617, 1.139, .225],
    [2.813, 3.214, 3.666, 1.139, .217], [3.295, 3.199, 3.595, 1.105, .17],
    [3.538, 3.179, 3.489, .995, .152], [3.623, 3.182, 3.356, .753, .064]], round);
  k.both(s => {
    const side = far ? [stations[1], stations[3], stations[5], stations[7]] : stations.slice(1, -1);
    k.loft(red, side.map(([z, lo, h, w]) => [z, lo + .038, h, .084, .053, s * (w - .084)]), k.pick(3, 2, 1));
    k.loft(cream, side.map(([z, , h, w]) => [z, h - .077, h + .037, .095, .033, s * (w - .078)]), k.pick(3, 2, 1));
    windows(k, s);
    k.loft(cream, side.map(([z, , h, w]) => [z, h + .564, h + .665, .112, .039, s * (w - .11)]), k.pick(2, 1, 1));
    if (!far) {
      k.path(nickel, side.map(([z, , h, w]): V => [s * (w + .015), h - .081, z]), .019);
      k.path(nickel, side.map(([z, lo, , w]): V => [s * (w + .004), lo + .116, z]), .023);
    }
    mouldings(k, s); lettering(k, s);
  });
  screen(k); screen(k, true); tickets(k); saloon(k); entry(k); brightwork(k);
  destination(k); destination(k, true);
}

const marker = '#332721', tape = '#d69a4f', highlight = '#edbb79', soot = '#3b342f', redLead = '#a2281c';
const tau = Math.PI * 2;

// A rough cut across two layers of paper with a fluted one between them.
function cutEdge(k: BodyKit, outside: V[], inside: V[]) {
  k.drape([outside, inside], [1.074, .077], kraft, p => {
    p.box(highlight, 0, 1, 100, 11);
    p.box(highlight, 0, 88, 100, 11);
    for (let j = 0; j < 36; j++) {
      const a = 100 * j / 36;
      p.line(tape, 10, [a, 15], [a + .68, 19], [a + 1.21, 81], [a + 1.95, 81], [a + 2.778, 15]);
    }
  }, .012);
}

function barrel(k: BodyKit) {
  const n = k.pick(36, 20, 10);
  const circle = (r: number, y: number, z: number, sign: number) => Array.from({ length: n + 1 }, (_, j): V => {
    const a = tau * j / n;
    return [r * Math.sin(a) * sign, y + r * Math.cos(a), z];
  });
  const a = circle(.637, belly, -3.955, -1), b = circle(.584, belly + .084, -2.155, -1);
  k.drape(a.map((p, i) => [p, b[i]]), [.566, .798], card, p => {
    p.box(soot, 1.7, 0, 29, 100);
    for (let i = 0; i < 84; i++) {
      const t = (i + .516) * 100 / 84;
      p.line('#4b3c33', .265, [2.4, t], [30 + Math.sin(i) * 1.56, t + .42]);
      p.line('#b77d46', .233, [32, t], [96, t + .41]);
    }
    for (const x of [3, 30, 63, 94]) {
      const d = x === 3 || x === 63 ? .86 : -1.04;
      p.fill(tape, [x, 0], [x + 4.9, 0], [x + 4.9 + d, 100], [x + d, 100]);
      p.line(highlight, .49, [x + .8, 0], [x + .8 + d, 100]);
      p.line(kraft, .32, [x + 5, 0], [x + 5 + d, 100]);
      for (let j = 0; j < 20; j++) {
        const y = j * 5 + 2.25, q = x + 2.5 + d * y / 100 + .341 * Math.sin(j);
        p.disc(marker, q, y, 1.61, .827);
        p.disc(tape, q + .082, y + .044, .687, .341);
      }
    }
    for (const h of [9, 89]) {
      p.line(kraft, .35, [42, h - 4], [57, h - 4], [57, h + 4], [42, h + 4], [42, h - 4]);
      for (const d of [46.5, 52.5]) {
        p.line(kraft, .557, [d, h + 2.3], [d, h - 2.1]);
        p.line(kraft, .557, [d - 1.94, h - .5], [d, h - 2.1], [d + 1.94, h - .5]);
      }
    }
  }, .027);
  if (k.lod !== 2) cutEdge(k, circle(.642, belly, -3.968, 1), circle(.528, belly, -3.964, 1));
  k.tube(card, [0, belly + .055, -3.6], [0, belly + .092, -2.104], .529, .519, n);
}

function lid(k: BodyKit) {
  const n = k.pick(32, 18, 10), pin: V = [0, belly, -4.001];
  k.spring('lid', pin, { lose: 9, toss: [-6, 3.17, -5.14], roll: .553, off: [[0, .423, 643, 257, .76, 'ring']] }, () => {
    k.tube('rim', [0, belly, -4.016], [0, belly, -4.121], .574, .331, n);
    k.tube(nickel, [0, belly, -3.953], [0, belly, -4.036], .58, .571, n);
    if (k.lod !== 2) {
      k.rotate(pin, [0, Math.PI / 2, 0], () =>
        k.lathe(nickel, pin, [[.012, .569], [.025, .59], [.047, .572], [.044, .524], [.028, .529]], n));
      for (let i = 0; i < (k.lod ? 1 : 3); i++) {
        const d = -4.055 - .036 * i, r = .483 - .097 * i;
        k.tube('metal_dark', [0, belly, d + .019], [0, belly, d - .003], r + .011, r, n);
        k.tube(nickel, [0, belly, d - .003], [0, belly, d - .017], r, r - .018, n);
      }
    }
    k.rotate(pin, [0, 0, .337], () => {
      k.path(ink, [[-.157, belly, -4.119], [-.147, belly, -4.224], [-.111, belly, -4.249],
        [.108, belly, -4.249], [.148, belly, -4.232], [.157, belly, -4.121]], .034, k.pick(8, 6, 4));
      if (!k.lod) k.both(s => k.box('metal_dark', [.157 * s, belly, -4.144], [.081, .125, .035], .011));
    });
  });
}

function rakes(k: BodyKit) {
  k.both(s => {
    const n = k.pick(12, 8, 5), x = .507 * s;
    const back = (a: number): V => [s * a, 1.433 + .014 * a, -4.022 + .33 * a];
    k.path('wood', [[s * .504, 1.423, -3.83], [s * .746, 1.927, -3.628], [s * .837, 2.397, -2.79]], .038);
    k.tube('metal_dark', back(0), back(1.046), .063, .054, 6);
    k.tube(redLead, back(.498), [x + s * .086, 1.617, -3.76], .076, .054, 6);
    for (let j = 0; j < n; j++) {
      const a = (j + .517) / n, p = back(a);
      k.path(redLead, [p, [s * a, 1.121, p[2] - .116], [s * a, 1.051, p[2] - .196]], k.pick(.028, .037, .049), 4, .017);
    }
  });
}

// Turn each pair together. Undo the middle crank's angle on the rod so that its two ends
// describe exactly the same circle as the pins on the other two wheels.
function drivers(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(24, 13, 9), y = 2.098, rear = 2.32;
  const rate = { hz: 4.7, damping: .72, limit: 2.34 };
  for (let i = 0; i < 3; i++) {
    const z = -3.597 + i * .535;
    k.spring('wheel' + i, [0, y, z], { parent: 'boiler', rear, ...rate }, () => k.both(s => {
      k.tube(kraft, [s * .904, y, z], [s * .981, y, z], .256, .252, n);
      const rim = (r: number) => Array.from({ length: n + 1 }, (_, j): V =>
        [s * .99, y + r * Math.cos(tau * j / n), z - s * r * Math.sin(tau * j / n)]);
      k.drape([rim(.238), rim(.03)], [.532, .156], redLead, p => {
        p.box(black, 0, 0, 100, 15); p.box(ivory, 0, 12, 100, 6);
        for (let a = 0; a < 12; a++) p.line(ivory, 11, [a * 100 / 12 + 3, 21], [a * 100 / 12 + 2.8, 77]);
        p.box(black, 37, 18, 26, 41); p.box(black, 0, 83, 100, 17);
      }, .013);
      if (!far) {
        k.tube(nickel, [s * .976, y, z], [s * 1.027, y, z], .063, .041, k.pick(9, 6, 4));
        k.tube(ink, [s * .983, y + .127, z], [s * 1.061, y + .127, z], .05, .038, 7);
        if (near) k.tube(nickel, [s * 1.057, y + .127, z], [s * 1.081, y + .127, z], .026, .026, 6);
      }
    }));
  }
  k.spring('rod', [0, y + .127, -3.062], { parent: 'wheel1', rear: -rear, ...rate }, () => k.both(s => {
    k.box('wood', [s * 1.036, y + .127, -3.062], [.034, .051, 1.159], near ? .012 : 0);
    if (!far) k.box(cream, [s * 1.053, y + .113, -3.062], [.008, .012, 1.11]);
  }));
}

const joint = 2.891;
function funnel(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(21, 11, 6), pin: V = [stackX, joint, stackZ];
  // The upper tube is only taped on at the back.
  k.spring('funnel', pin, { parent: 'boiler', wind: .218, horn: 1.25, hz: 2.23, damping: .36, force: [0, .194, -.217],
    flutter: .044, limit: .935, low: -.133, stop: [[0, .12, 238, 92, .23, 'clack']] }, () => {
    const ring = (r: number, h: number) => Array.from({ length: n + 1 }, (_, i): V => {
      const a = tau * i / n;
      return [stackX + r * Math.sin(a), h, stackZ + r * Math.cos(a)];
    });
    k.drape([ring(.302, 3.501), ring(.182, 3.269), ring(.195, joint)], [.689, .309], soot, p => {
      for (let j = 0; j < 43; j++) p.line('#47392e', 1.1, [j * 2.4, 0], [j * 2.4 + 1, 91]);
      for (const y of [4, 83]) {
        p.box(tape, 0, y, 100, 14); p.box(highlight, 0, y + 2, 100, 2);
        for (let j = 0; j < 17; j++) p.disc(marker, j * 100 / 17 + 2, y + 8, 1.14, 2.64);
      }
      p.line(kraft, 2, [29, 0], [27, 77], [26, 100]);
    }, .021);
    if (!far) cutEdge(k, ring(.307, 3.508), ring(.242, 3.502));
    k.tube(ink, [stackX, 3.334, stackZ], [stackX, 3.466, stackZ], .181, .259, n);
    for (let i = 0; i < 4; i++) {
      const r = .176 - Math.max(0, i - 1) * .049, y = 3.564 + i * .088, z = stackZ + .162 * i;
      k.oval(wool, [stackX, y, z], [r, r, r * 1.17], k.pick(9, 6, 4));
      if (near) for (const s of [-1, 1]) k.oval(wool, [stackX + s * r * .703, y - .023, z + s * .045], [r * .56, r * .64, r * .63], 6);
    }
  });
}

// The frame extends to the end of the luggage rack. Everything above it fits under the card.
function luggage(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.reveal('boiler', () => {
    k.box(ink, [0, 2.044, -2.888], [1.694, .081, 1.245], near ? .03 : 0);
    k.box(nickel, [0, 1.974, -3.507], [1.983, .119, .146], .029);
    k.box(ink, [0, 2.342, -2.224], [1.067, .362, .047], .021);
    if (!far) {
      for (let j = -3; j <= 3; j++) {
        const y = 2.337 + j * .049;
        k.box(nickel, [0, y, -2.258], [1.078 - .067 * Math.abs(j), .024, .049], near ? .008 : 0);
      }
      k.tube(line, [0, 2.414, -2.243], [0, 2.414, -2.309], .079, .071);
      for (let j = -3; j <= 3; j++) k.box(nickel, [j * .228, 2.097, -2.886], [.039, .037, 1.22]);
    }
    k.both(s => {
      const x = .379 * s, z = s < 0 ? -3.021 : -2.79, top = s > 0 ? 2.378 : 2.338;
      const leather = s > 0 ? kraft : '#9b4324', p: V = [x, 2.21, z];
      k.rotate(p, [0, s * .092, 0], () => {
        k.box(leather, [x, (top + 2.104) * .5, z], [.681, top - 2.104, .558], .046);
        if (far) return;
        k.box(card, [x, top - .068, z], [.69, .027, .566], .012);
        for (const d of [-.206, .206]) {
          const a = x + d;
          k.box(ink, [a, top - .128, z], [.057, .279, .571], near ? .014 : 0);
          k.box('bronze', [a, top - .104, z - .291], [.079, .077, .022]);
          if (near) k.box(kraft, [a, top - .104, z - .304], [.051, .043, .008]);
        }
        k.path(ink, [[x - .081, top - .141, z - .266], [x - .081, top - .141, z - .337],
          [x + .078, top - .141, z - .337], [x + .078, top - .141, z - .269]], .023);
      });
      if (far) return;
      k.path(nickel, [[s * .902, 2.014, -2.219], [s * .902, 2.049, -3.347],
        [s * .772, 2.053, -3.471], [s * .001, 2.053, -3.471]], .044, 7);
      k.box(red, [.87 * s, 1.951, -3.451], [.157, .215, .171], .042);
      k.box('lamp_indicator', [.864 * s, 1.951, -3.537], [.083, .067, .017]);
    });
  });
}

function passenger(k: BodyKit) {
  gull(k, [-.646, 3.584, -2.103], ([x, y, z]) => {
    const p: V = [x, y, z];
    k.rotate(p, [.132, -.186, -.183], () => {
      k.box('#ffd29f', [x, y - .064, z], [.196, .138, .01]);
      if (k.lod === 2) return;
      k.box(redLead, [x, y - .038, z - .006], [.189, .017, .006]);
      for (let j = 0; j < 3; j++) {
        const a = x + j * .049 - .053;
        k.tube(ink, [a, y - .094, z], [a, y - .094, z - .011], .012, .012, 6);
      }
    });
  });
}

function blower(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(18, 9, 6);
  const p: V = [0, belly, -3.797];
  k.spring('fan', p, { parent: 'boiler', axis: [0, 0, 1], motor: -17 }, () => {
    k.tube(line, [0, belly, -3.721], [0, belly, -3.877], .112, .086, n);
    for (let j = 0; j < 5; j++) k.rotate(p, [0, 0, j * tau / 5], () => {
      k.rotate([0, belly + .272, p[2]], [0, .218, .254], () =>
        k.box(redLead, [0, belly + .272, p[2]], [.181, .373, .036], near ? .016 : 0));
    });
  });
  k.spring('paper', [0, belly, -3.939], { parent: 'boiler', flutter: .107, horn: .193, limit: .22,
    hz: 5.9, damping: .26, axis: [0, 0, 1] }, () => k.both(s => {
    for (let i = 0; i < (far ? 2 : 3); i++) {
      const strips = k.pick(9, 5, 3), span = [.722, .889, .617][i];
      const row = (side: number) => Array.from({ length: strips + 1 }, (_, j): V => {
        const t = j / strips, fold = .042 * Math.sin(t * 9.47 + i), r = .094 * (1 - .95 * t);
        return [s * (.421 + t * span), belly - .386 + .117 * i + t * (.118 + .071 * i) + fold + side * r,
          -3.948 - fold * .463 + t * t * .487 + .014 * side * (1 - t)];
      });
      k.drape([row(1), row(-1)], [.434, .133], '#ed4612', pen => {
        for (let j = 0; j < 15; j++) pen.box(j % 2 ? '#ff7119' : '#ff9c38', 0, j * 6.7, 100, 3.1);
      }, .011);
    }
  }));
}

function guard(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.tube(ink, [0, belly, -3.696], [0, belly, -3.628], .568, .589, k.pick(28, 14, 8));
  if (far) return;
  if (near) for (const r of [.186, .357, .491]) k.hoop(nickel, 'z', [0, belly, -3.891], r, .011, 25);
  const spokes = near ? 12 : 7;
  for (let j = 0; j < spokes; j++) {
    const t = j * tau / spokes;
    k.tube('metal_dark', [0, belly, -3.929], [.584 * Math.sin(t), belly + .584 * Math.cos(t), -3.876], .013, .013, 4);
  }
  k.tube(nickel, [0, belly, -3.883], [0, belly, -3.947], .094, .084, k.pick(14, 7, 4));
}

function engine(k: BodyKit) {
  const n = k.pick(18, 10, 6), far = k.lod === 2;
  barrel(k); guard(k); rakes(k);
  k.both(s => {
    const x = s * .746;
    k.box(kraft, [x, 2.104, -3.018], [.379, .217, 1.795]);
    if (!far) {
      k.box(card, [x, 2.211, -3.042], [.376, .031, 1.768]);
      k.box(card, [x, 2.102, -3.922], [.372, .209, .037]);
      for (const z of [-3.716, -2.353]) k.box(tape, [x, 2.115, z], [.388, .243, .099]);
      if (!k.lod) {
        const p: V = [x, 2.102, -3.95];
        k.rotate(p, [0, 0, -.228 * s], () => k.box(tape, p, [.132, .214, .018]));
        k.box(highlight, [x, 2.102, -3.961], [.013, .187, .008]);
        for (let j = 0; j < 3; j++) k.box(kraft, [x + s * .132, 2.039 + j * .056, -3.944], [.025, .019, .008]);
      }
    }
  });
  k.tube(card, [.39, 2.205, stackZ], [stackX, 2.576, stackZ], .209, .195, n);
  k.tube(soot, [stackX, 2.431, stackZ], [stackX, joint, stackZ], .216, .199, n);
  k.tube(card, [stackX, joint - .096, stackZ], [stackX, joint, stackZ], .223, .212, n);
  k.oval(card, [-.672, 2.399, -2.779], [.216, .371, .218], k.pick(12, 7, 6));
  if (far) k.tube(tape, [-.672, 2.687, -2.779], [-.672, 2.794, -2.779], .149, .152, n);
  if (!far) {
    k.tube(kraft, [-.672, 2.227, -2.779], [-.672, 2.389, -2.779], .247, .211, n);
    k.tube(tape, [-.672, 2.384, -2.779], [-.672, 2.457, -2.779], .223, .224, n);
    k.tube(kraft, [-.672, 2.681, -2.779], [-.672, 2.763, -2.779], .151, .126, n);
    k.tube(tape, [-.672, 2.752, -2.779], [-.672, 2.794, -2.779], .157, .153, n);
    k.tube(card, [-.672, 2.788, -2.779], [-.672, 2.802, -2.779], .112, .112, n);
    k.tube(tape, [stackX, 2.468, stackZ], [stackX, 2.546, stackZ], .228, .228, n);
    k.tube(kraft, [stackX, joint, stackZ - .031], [stackX, joint + .01, stackZ - .031], .162, .168, n);
    k.box(tape, [stackX, joint, stackZ + .197], [.144, .19, .036]);
  }
}

export default {
  id: 'replacement', name: 'Replacement Bus', frames: ['sixpence'],
  line: 'The train is a bus today. It will call at everywhere, briefly, from above.',
  paint: [red, cream, '#cf7444'],
  horn: [[0, .067, 372, 121, .396, 'clack'], [.046, 1.339, 707, 611, .081, 'noise'],
    [.084, .564, 857, 851, .625, 'ring'], [.089, .394, 1647, 1644, .179, 'sine'],
    [.528, .731, 583, 578, .645, 'ring'], [.536, .551, 1169, 1171, .252, 'sine'],
    [1.312, .09, 1216, 286, .46, 'clack']],
  draw(k) {
    coach(k);
    lid(k);
    k.spring('boiler', [0, belly, -3.027], { lose: 9, hit: 2, float: true, toss: [5.23, 3.076, -4.3],
      off: [[0, .187, 670, 144, .314, 'noise'], [.101, .139, 199, 78, .43, 'thump']] }, () => engine(k));
    drivers(k); funnel(k); blower(k); luggage(k); passenger(k);
  },
} satisfies Body;
