/** One open brolly under the sheet. The sheet keeps the shape of its ribs when it blows away. */
import type { Body, BodyKit, Sign, V } from '../body.ts';
import { face } from '../body.ts';
import { add, tau } from '../kit.ts';
import { cloth, fold, stitch, strip } from '../cloth.ts';
import { gull } from '../gull.ts';

const lilac = '#914eba', shadow = '#692e89', pink = '#eba5c6', chrome = 'metal_bright', tea = '#d8b68a';
const bores = [[.064, 2.309, .216], [.515, 2.25, .125]];
const plum = 'primary', cream = 'secondary', honey = 'accent', cherry = '#ac214b', icing = '#ffe5ca';

// One little cabbage rose. Give it a pair of dusty leaves and a curl of the paler silk inside.
function rose(p: Sign, x: number, y: number, r: number, aspect: number) {
  const d = r * aspect;
  const petal = (ink: string, width: number, lobes: number, turn: number) => {
    p.fill(ink, ...Array.from({ length: 4 * lobes }, (_, i): [number, number] => {
      const a = i * tau / (4 * lobes) + turn, f = width * (i % 4 ? 1 : .8);
      return [x + r * f * Math.cos(a), y + d * f * Math.sin(a)];
    }));
  };
  for (const s of [-1, 1]) {
    p.fill('#65417f', [x, y + .45 * d], [x + .79 * s * r, y + .15 * d], [x + s * r * 1.61, y + d * .91],
      [x + s * r * .8, y + d * .99]);
  }
  petal('#cd749e', 1, 6, y); petal('#a33a73', .768, 5, x);
  petal(pink, .646, 4, .3 * x); petal('#b64b83', .429, 3, .7 * x);
  p.disc('#ffd2b6', x + .08 * r, y - .071 * d, .21 * r, .21 * d);
}
function border(p: Sign, folds: number, ratio: number) {
  for (let j = 0; j <= folds; j++) {
    const x = j * 100 / folds;
    p.fill('#773b96', [x, 12 + 19 * Math.sin(j)], [x + 8 / folds, 96], [x - 9 / folds, 96]);
    if (j < folds) rose(p, x + 51 / folds, 40 + 14 * Math.sin(2.36 * j), 21 / folds, ratio);
  }
  p.box(shadow, 0, 86, 100, 14); p.box(pink, 0, 89, 100, 2.7); p.box('#c26d9f', 0, 96, 100, 4);
  stitch(p, icing, 83, folds * 5, 1.75);
}
function brolly(k: BodyKit, bare: boolean) {
  const n = bare ? k.pick(3, 2, 2) : k.pick(5, 3, 5), m = k.pick(4, 3, 2), ribs = 10, z = bare ? .58 : .171;
  const at = (u: number, v: number): V => {
    const a = u * tau / ribs, tilt = .053 + 1.46 * v, bow = Math.sin(Math.PI * u) ** 2;
    const r = Math.sin(tilt) * ((bare ? 1.241 : 1.403) - .075 * v * bow);
    return [Math.sin(a) * r, 3.877 - (bare ? .377 : .532) * (1 - Math.cos(tilt)) + .086 * bow * v * v, z - Math.cos(a) * r];
  };
  if (k.lod === 2) k.drape(cloth(bare ? 12 : 20, n, (u, v) => at(ribs * (1 - u), v)), [.136, .078], bare ? honey : lilac, () => {}, .018);
  for (let i = 0; i < ribs; i++) {
    const rim = Array.from({ length: m + 1 }, (_, j) => at(i + j / m, 1));
    const seams = Array.from({ length: n + 1 }, (_, j) => at(i, j / n));
    if (k.lod !== 2) {
      if (bare) k.drape(cloth(m, n, (u, v) => at(i + 1 - u, v)), [.23, .31], i % 2 ? plum : honey, () => {}, .018);
      else k.dark(i % 2 ? .51 : .44, () => {
        for (let j = 0; j < n; j++) strip(k, i % 2 ? 'torch' : '#cb7dee', m,
          (u, e) => at(i + u, (j + 1 - e) / n), [0, -.024, 0]);
      });
      if (!k.lod || !bare) k.path(bare ? chrome : shadow, rim, .02, k.lod ? 4 : 5);
      if (bare && !k.lod) k.tube(chrome, [0, 3.608, z], at(i, .92), .014, .009, 5);
      if (!k.lod) k.oval(bare ? chrome : pink, rim[0], [.037, .036, .037], 7, 3);
    }
    if (!bare || k.lod !== 2) k.path(bare ? chrome : shadow, k.lod === 2 ? seams.slice(2) : seams, .015, k.pick(6, 4, 3));
  }
  k.oval(bare ? honey : lilac, [0, 3.87, z], [.153, .018, .153], k.pick(14, 9, 6), 3);
  if (bare) k.tube(chrome, [0, 3.148, z], [0, 3.861, z], .032, .027, 8);
}

function valance(k: BodyKit, s: number) {
  const right = s > 0;
  const side = cloth(k.pick(50, 24, 12), k.pick(4, 3, 2), (u, v) => {
    const t = right ? 1 - u : u, { along, lift } = fold(t, v, 10);
    const z = 2.666 - (1 - along) * (3.676 + .509 * v);
    const h = 3.412 - .199 * Math.max(0, z - 1.422);
    return [s * (1.036 + .092 * Math.sqrt(v) + (.085 + .107 * Math.abs(2 * u - 1)) * lift), h + (2.439 - h) * v, z];
  });
  k.rail(shadow, [[-1.475, -.964], [1.33, 1.33], [2.67, 2.67]].map(([a, b]) => {
    const x = .99 * s, h = 3.402 - .195 * Math.max(0, b - 1.33);
    return [[x - .009, 2.44, a], [x + .009, 2.44, a], [x + .009, h, b], [x - .009, h, b]];
  }));
  k.drape(side, [3.98, .936], lilac, p => {
    for (let j = 0; j <= 10; j++) p.fill('#803ea3', [j * 10 - .62, 100], [j * 10, 42 - 34 * Math.cos(j)], [j * 10 + .62, 100]);
    for (let j = 0; j < 6; j++) for (const y of [12, 87]) rose(p, 6.9 + j * 17.12, y, 2.26, 4.21);
    const name = right ? ['PARTIES, WAKES,', 'SCHOOL FETES.'] : ['SPOOKY GRAHAM'];
    for (const [j, words] of name.entries()) {
      const w = 87 / words.length, h = right ? 20 : 38;
      for (let i = 0; i < words.length; i++) {
        const x = 6.52 + w * i, y = (right ? 25 + j * 31 : 28) + (!right && i === 9 ? 9 : 1.45 * Math.sin(i * 2.13));
        const ink = i % 2 ? '#ffce74' : icing;
        p.text('#562565', words[i], x, y + 2, w * .69, h, .015, 3.01);
        p.text(ink, words[i], x, y, w * .69, h, .015, 1.88);
      }
    }
  }, .022);
  if (k.lod < 2) {
    k.path(shadow, side[0].filter((_, i) => !(i % 2)), .027, 4);
    k.dark(.64, () => k.path('torch', side[side.length - 1].filter((_, i) => !(i % 2)), .023, 4));
  }
}
function hem(k: BodyKit, s: number) {
  const n = 14;
  k.spring('hem' + s, [1.116 * s, 2.46, 0], {
    parent: 'sheet', axis: [0, 0, s], hz: 2.14, damping: .29, limit: .806, low: 0,
    wind: .134, rear: s * .21, force: [s * .086, -.129, .106], flutter: .044, horn: .796,
    move: m => Math.min(.804, m.air * 3.7),
  }, () => {
    const rows = cloth(n * k.pick(6, 3, 2), k.pick(4, 3, 2), (u, v) => {
      const { along, lift } = fold(s < 0 ? u : 1 - u, v, n), z = (along - .5) * 5.407;
      const y = 2.007 - .314 * Math.exp(-z * z * 1.98) + .064 * Math.sin(6.71 * z) + .029 * Math.sin(z * 12.8);
      const low = Math.max(y, k.arch(z, 1.45) + .114);
      return [s * (1.124 + .081 * v + .248 * lift), 2.46 + v * (low - 2.46), z];
    });
    k.drape(rows, [5.38, .66], lilac, p => border(p, n, 8), .022);
    if (!k.lod) k.dark(.46, () => k.path('torch', rows[rows.length - 1], .021, 4));
    if (!k.lod) for (const end of [-1, 1]) {
      const last = end * s > 0 ? 0 : rows[0].length - 1;
      for (const i of [0, 2, 4]) k.path(pink, rows.map(row => add(row[last ? last - i : i], [s * .009, 0, 0])), .011, 4);
    }
    const at = (x: number, y: number): V => [s * x, y, -2.059];
    k.box(shadow, at(1.249, 2.233), [.068, .358, .512], .017);
    k.number(face(s), at(1.286, 2.233), .454, plum);
  });
}

function end(k: BodyKit, s: number) {
  const back = s > 0, n = 6;
  const rows = cloth(n * k.pick(6, 3, 2), k.pick(4, 3, 2), (u, v) => {
    const { along, lift } = fold(u, v, n), x = 2 * along - 1;
    const y = back ? 3.224 - .055 * x * x : 2.587 - .019 * x * x;
    const hem = (back ? 2.021 : 2.078) + .027 * Math.sin(x * 15);
    return [x * s * (1.119 + .074 * v), y + v * (hem - y), s * (2.695 + .055 * v + .126 * lift)];
  });
  k.drape(rows, [.748, back ? .401 : .183], lilac, p => border(p, n, back ? 2 : 4.6), .018);
  if (k.lod < 2) k.dark(.46, () => k.path('torch', rows[rows.length - 1], .019, 5));
  if (back) {
    const label = cloth(k.pick(8, 4, 2), k.pick(2, 1, 1), (u, v) => [
      (u - .5) * 1.56, 2.786 - .45 * v + .052 * (u - .5), 2.765 + .042 * v + .012 * Math.sin(9 * u),
    ]);
    k.drape(label, [1.537, .415], icing, p => {
      p.text(shadow, 'HAUNT AT 40', 9, 15, 77, 28, 0, 1.85);
      p.disc(shadow, 89, 17, 1.8, 6.6); p.disc(icing, 89, 17, .74, 2.9); p.disc(shadow, 91, 43, .84, 3.1);
      p.text(shadow, 'DO NOT IRON.', 9, 56, 82, 27, 0, 1.85);
      for (const y of [4, 95]) stitch(p, cherry, y, 22, 2.5);
    }, .012);
  }
}

function van(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, n = k.pick(12, 8, 5);
  k.deck(tea, 1.732, false);
  k.loft(tea, [[-2.665, 2.112, 2.371, .761, .093], [-2.467, 2.069, 2.515, .902, .145],
    [-1.436, 2.101, 2.576, .906, .094], [-1.29, 2.109, 2.59, .881, .042]], k.pick(3, 2, 1));
  const wind: V = [0, 2.973, -1.142];
  k.rotate(wind, [.575, 0, 0], () => {
    k.box('glass', wind, [1.763, .943, .014]);
    k.both(s => {
      k.box(tea, [s * .883, wind[1], wind[2]], [.077, 1.015, .114], near ? .033 : 0);
      if (!far) {
        k.box('metal_dark', [s * .419, 2.62, -1.16], [.589, .015, .019]);
        k.tube(chrome, [s * .704, 2.539, -1.16], [s * .404, 2.62, -1.16], .014, .021, 5);
      }
    });
  });
  k.box(tea, [0, 3.361, -.254], [1.86, .081, 1.551], .035);
  k.loft(tea, [[.395, 2.2, 3.4, .919, .121], [.683, 2.19, 3.274, .927, .152],
    [2.211, 2.219, 3.117, .851, .133], [2.427, 2.263, 3.004, .809, .064]], k.pick(3, 2, 1));
  k.both(s => {
    const x = .879 * s;
    k.box(tea, [x, 2.435, -.504], [.104, .404, 1.731], near ? .045 : 0);
    k.box('glass', [x, 2.973, -.205], [.018, .715, 1.206]);
    k.box(tea, [x, 2.963, .368], [.109, .913, .135]);
    if (!far) {
      k.box(chrome, [.95 * s, 2.565, .052], [.043, .04, .226]);
      k.box('metal_dark', [.399 * s, 2.732, 2.426], [.637, .346, .041], .019);
      k.box(chrome, [.143 * s, 2.482, 2.456], [.129, .046, .055]);
      k.box(plum, [x, 1.971, -.052], [.183, .495, 1.405], .025);
      k.sign(face(s), [.977 * s, 1.973, -.054], [1.373, .459], icing, p => {
        for (let i = 0; i < 13; i++) p.box(cherry, (i + .25) * 100 / 13, 0, 3.45, 100);
        for (const y of [7, 93]) p.box(cherry, 0, y, 100, 3);
      });
      k.box(chrome, [x, 1.689, -.048], [.253, .046, 1.501], .015);
    }
    const foot: V = [s * .51, 2.151, 2.487];
    k.oval(plum, foot, [.315, .102, .275], n);
    k.oval(cream, add(foot, [0, .075, 0]), [.303, .154, .266], n);
    k.oval('fur', add(foot, [0, .183, .101]), [.119, .119, .11], n);
    if (near) for (let i = 0; i < 10; i++) {
      const a = i * 2.4;
      k.oval('fur', add(foot, [.101 * Math.cos(a), .175 + .098 * Math.sin(a), .149]), [.048, .061, .058], 6, 3);
    }
  });
  k.reveal('sheet', () => {
    k.box('metal_dark', [-.369, 2.322, -2.681], [.58, .255, .057], .024);
    if (!far) for (let j = 0; j < 6; j++) k.box(chrome, [-.371, 2.214 + j * .042, -2.712], [.509, .012, .028]);
    k.both(s => {
      k.number(face(s), [s * .939, 2.433, -.529], .454, plum);
      if (far) return;
      const x = s * .935;
      for (const z of [-1.29, .244]) k.box('metal_dark', [x, 2.432, z], [.012, .382, .013]);
      k.box(chrome, [x, 2.273, -.509], [.015, .024, 1.536]);
      k.box(chrome, [x, 2.345, 1.205], [.037, .063, 1.824]);
      k.box('metal_dark', [x, 2.725, .673], [.017, .81, .015]);
      k.box(chrome, [x, 2.795, .807], [.031, .034, .171]);
    });
    if (!far) k.box('metal_dark', [0, 2.628, 2.432], [.015, .716, .025]);
    brolly(k, true);
  });
}

function hardware(k: BodyKit) {
  // Different bores, one plenum. Both trumpets sit under the bottom of the glass.
  const n = k.pick(18, 10, 7);
  k.box(chrome, [0, 1.919, -2.803], [2.27, .121, .147], .034);
  k.box(chrome, [0, 1.939, 2.789], [2.276, .136, .166], k.lod ? 0 : .037);
  k.box('metal_dark', [0, 2.01, -2.822], [1.98, .143, .097], k.lod ? 0 : .026);
  k.both(s => {
    const x = .723 * s;
    k.box(chrome, [x, 2.042, -2.523], [.128, .155, .574]);
    k.box(chrome, [x, 2.018, 2.603], [.128, .181, .396]);
    k.box('lamp_head', [x, 2.017, -2.874], [.403, .076, .043], k.lod ? 0 : .016);
    k.box('lamp_indicator', [.98 * s, 2.017, -2.884], [.079, .067, .048]);
    k.box('metal_dark', [x, 1.935, 2.866], [.418, .117, .03]);
    k.box('lamp_brake', [x, 1.962, 2.885], [.26, .029, .014]);
    k.box('lamp_tail', [x, 1.914, 2.885], [.26, .028, .014]);
    if (k.lod < 2) {
      k.box('lamp_indicator', [x + s * .168, 1.94, 2.884], [.054, .084, .014]);
      k.box('lamp_reverse', [x - s * .168, 1.94, 2.884], [.054, .084, .014]);
    }
  });
  k.plate('back', [0, 1.946, 2.892], 'B00 HOO', .657);
  k.plate('front', [-.605, 2.239, -2.86], 'B00 HOO', .657);
  k.box(chrome, [-.605, 2.24, -2.807], [.709, .199, .091], .016);
  k.box(chrome, [-.605, 2.136, -2.802], [.469, .157, .077]);
  for (const [x, y, r] of bores) {
    const p: V = [x, y, -2.961];
    k.tube(chrome, [x, y, -2.466], [x, y, -2.883], r * .55, k.lod === 2 ? r : r * .791, n);
    k.tube('metal_dark', [x, y, -2.88], [x, y, -2.892], r * .76, r * .754, n);
    if (k.lod < 2) {
      k.rotate(p, [0, Math.PI / 2, 0], () => k.lathe(chrome, p, [
        [-.118, r * .762], [-.043, r * .903], [.006, r * 1.068], [.034, r * .962],
        [.012, r * .813], [-.097, r * .684],
      ], n));
      for (let j = -2; j <= 2; j++) {
        const a = y + r * j * .293, w = r * Math.sqrt(.692 - .086 * j * j);
        k.tube(chrome, [x - w, a, -2.935], [x + w, a, -2.935], .008, .008, 4);
      }
    }
  }
}

function bonnet(k: BodyKit) {
  const clothTop = cloth(k.pick(30, 18, 12), k.pick(4, 3, 2), (u, v) => {
    const { along, lift } = fold(u, v, 6), x = 1 - 2 * along;
    return [x * (1.117 - .013 * v), 2.659 - .074 * v - .019 * x * x + .042 * lift, -1.385 - v * 1.33];
  });
  k.drape(clothTop, [.649, .393], lilac, p => {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) rose(p, 10 + i * 24 + j % 2 * 7, 17 + j * 32 + 2 * Math.sin(i * 2), 6.5 - .62 * j, 1.64);
    for (const y of [5, 94]) stitch(p, pink, y, 24, 1.36);
  }, .021);
  if (k.lod !== 2) for (const edge of [0, clothTop.length - 1]) k.path(shadow, clothTop[edge], .022, 5);
}

function sheet(k: BodyKit) {
  const far = k.lod === 2;
  k.spring('sheet', [0, 2.385, -1.957], {
    axis: [0, 1, 0], rear: .019, limit: .024, hz: 2.16, damping: .4, hop: [0, .106, 0],
    lose: 12, toss: [5.46, 3.57, 5.15], float: true, off: [[0, .462, 1420, 143, .57, 'noise']],
  }, () => {
    k.dark(.49, () => {
      k.loft('torch', [[-2.709, 2.419, 2.541, 1.073, .051], [-2.442, 2.398, 2.558, 1.111, .08],
        [-1.477, 2.38, 2.613, 1.101, .102], [-1.363, 2.447, 2.616, 1.096, .065]], k.pick(3, 2, 1));
      k.loft('torch', [[-1.022, 3.36, 3.442, .99, .037], [-.849, 3.355, 3.495, 1.075, .062],
        [1.311, 3.243, 3.466, 1.077, .108], [2.545, 3.095, 3.224, 1.061, .057], [2.712, 3.051, 3.173, 1.052, .047]], k.pick(3, 2, 1));
    });
    k.both(s => {
      valance(k, s);
      k.path(shadow, [[1.11 * s, 2.46, -1.516], [s * 1.085, 2.607, -1.432], [s * 1.033, 3.382, -.947]], .049, k.pick(9, 6, 4));
      if (!far) k.dark(.67, () => k.path('torch', [
        [1.133 * s, 2.466, -1.504], [s * 1.116, 2.609, -1.439], [s * 1.074, 3.386, -.956],
      ], .018, 5));
    });
    bonnet(k); brolly(k, false); end(k, -1);
    if (!far) for (const [x, y, r] of bores) k.hoop(shadow, 'z', [x, y, -2.776], r * .881, .035, k.pick(18, 10, 7));
    if (!far) {
      const tail = (u: number, v: number): V => {
        const { along, lift } = fold(u, v, 6);
        return [2.16 * along - 1.08, 3.518 - .306 * v + .094 * lift, 1.19 + 1.534 * v];
      };
      k.dark(.505, () => {
        const n = k.pick(4, 2, 1);
        for (let j = 0; j < n; j++) strip(k, 'torch', k.pick(30, 18, 12), (u, e) => tail(u, (j + e) / n), [0, -.035, 0]);
      });
      k.path(shadow, Array.from({ length: 25 }, (_, i) => tail(i / 24, 1)), .022, 4);
    }
    k.tube(shadow, [-1.096, 3.15, 2.691], [1.096, 3.15, 2.691], .046, .046, k.pick(9, 6, 4));
    // A second, much smaller ghost has made itself comfortable under the sheet.
    const a: V = [-.647, 3.306, 2.137], n = k.pick(11, 7, 5);
    k.dark(.48, () => {
      k.oval('torch', a, [.167, .149, .238], n);
      k.oval('torch', add(a, [0, .139, -.096]), [.104, .112, .112], n);
      k.tube('torch', add(a, [0, .136, -.144]), add(a, [0, .111, -.32]), .066, .021, n);
      if (!k.lod) k.both(s => k.oval('torch', add(a, [s * .113, .032, .076]), [.068, .086, .193], 8, 4));
    });
  });
  k.both(s => hem(k, s));
  k.spring('back', [0, 3.156, 2.684], {
    parent: 'sheet', axis: [-1, 0, 0], low: 0, limit: 1.25, wind: .148, horn: 1.21,
    move: m => Math.min(1.22, 3.52 * m.air), hz: 1.91, damping: .372, flutter: .047,
  }, () => end(k, 1));
}
export default {
  id: 'graham', name: 'Spooky Graham', frames: ['stilts'],
  line: "The most feared van on the circuit. Please don't lift the sheet, it's cold.",
  paint: ['#892753', '#eda1ac', '#fda43c'],
  horn: [[0, .29, 163, 275, .61, 'sine'], [.232, .475, 273, 134, .63, 'sine'],
    [.028, .674, 497, 328, .24, 'noise'], [.752, .109, 918, 249, .59, 'noise'],
    [.757, .087, 213, 81, .42, 'thump'], [.912, .096, 809, 172, .34, 'noise']],
  draw(k) {
    sheet(k); van(k); hardware(k);
    gull(k, [-.643, 3.11, 2.144], b => k.tube(cream, b, add(b, [0, -.127, -.038]), .033, .018, 6));
  },
} satisfies Body;
