/** Three houses to a street. Each can lean round to see what the other two are up to. */
import type { Body, BodyKit, V } from '../body.ts';
import { face } from '../body.ts';
import { gull } from '../gull.ts';

const brick = '#b64b2a', slate = '#294763', sill = '#ffedc0', iron = 'trim', brass = '#e3a033';
const name = 'FORWARD CHAIN';
const homes = [
  { z: -2.23, eaves: 3.14, door: 'primary', pot: 3.852 },
  { z: .058, eaves: 3.164, door: 'secondary', pot: 3.765 },
  { z: 2.346, eaves: 3.188, door: 'accent', pot: 3.824 },
];
const half = 1.086, wall = .944, rise = .475;

const mortar = '#efb887', clay = ['#b44227', '#b6492a', '#cb572c', '#a73825', '#b9472c'];

// A single print for the whole elevation. Lay the flame in the same bond as the rest of the wall.
function bond(k: BodyKit, top: V[], bottom: V[], fire = false) {
  k.drape([top, bottom], [.884, .414], mortar, pen => {
    for (let j = 0; j < 15; j++) for (let i = 0; i <= 15; i++) {
      const x = i - .5 * (j % 2);
      const t = i % 5;
      const hot = fire && (j === 13 || j > 9 && t === 1 || j === 10 && t === 2 ||
        j === 9 && t === 1 || (j === 8 || j === 7) && t === 0 || j === 6 && t === 1 ||
        ((i === 6 || i === 9) && j > 1 && j < 9) || ((i === 5 || i === 10) && (j === 1 || j === 2)) ||
        j === 12 && t === 3 || (j === 11 || j === 10) && t === 4);
      const shade = (j * (j + 7) + 5 * i + i * j * 3) % clay.length;
      pen.box(hot ? '#ffbc36' : clay[shade], x * 100 / 15 + .14, j * 100 / 15, 6.36, 5.88);
    }
  });
}

function slates(k: BodyKit, s: number, p: V, pitch: number) {
  const [, y, z] = p, n = k.pick(7, 4, 1);
  k.rotate(p, [s * pitch, 0, 0], () => {
    k.box(slate, p, [2.243, .059, 1.24]);
    if (k.lod === 2) {
      k.both(t => k.box(sill, [t * 1.125, y - .002, z], [.057, .097, 1.246]));
      return;
    }
    for (let j = 0; j < n; j++) {
      const d = 1.22 / n, a = z + s * (j * d - .61);
      const edge = (w: number, h: number): V[] => [[-1.127 * s, y + h, a + s * w], [1.127 * s, y + h, a + s * w]];
      k.drape([edge(0, .035), edge(d + .012, .055)], [.787, .068], slate, pen => {
        for (let i = 0; i <= 13; i++) {
          const x = (i - .5 * (j % 2)) * 100 / 13;
          pen.box(['#284b6b', '#376183', '#325978', '#2d5277'][(i * 7 + j % 2) % 4], x + .19, 9, 7.38, 84);
          pen.box('#7192a8', x + .2, 91, 7.18, 4);
        }
      }, .021);
    }
    k.both(t => {
      k.box(sill, [t * 1.125, y - .002, z], [.057, .106, 1.246]);
      if (!k.lod) k.box(brick, [t * 1.154, y - .028, z], [.012, .019, 1.196]);
    });
  });
}

function roof(k: BodyKit, i: number) {
  const { z, eaves, pot } = homes[i], near = !k.lod, far = k.lod === 2, pitch = Math.atan(rise / half);
  k.both(s => slates(k, s, [0, eaves + rise / 2, z + half * .5 * s], pitch));
  k.box(brick, [0, eaves + rise + .04, z], [2.292, .075, .133], near ? .029 : 0);
  if (i === 1 && !far) {
    const p: V = [.611, eaves + rise / 2, z - .517];
    k.rotate(p, [-pitch, 0, 0], () => {
      k.box(iron, [p[0], p[1] + .057, p[2]], [.668, .037, .482]);
      for (const d of [-.224, 0, .224]) k.box('wood', [p[0] + d, p[1] + .089, p[2]], [.059, .043, .483]);
      for (const d of [-.144, .061]) k.box('wood', [p[0], p[1] + .111, p[2] + d], [.666, .026, .04]);
      if (near) k.box(slate, [p[0] + .203, p[1] + .122, p[2] + .143], [.22, .044, .231], .008);
    });
  }
  const x = i === 1 ? -.337 : .334, c = z + .751;
  k.box(brick, [x, (pot + eaves) * .5 - .083, c], [.566, pot - eaves - .115, .301]);
  k.box(sill, [x, pot - .179, c], [.635, .052, .374]);
  if (!far) {
    k.box(brick, [x, pot - .151, c], [.617, .047, .355]);
    if (near) for (let j = 0; j < 4; j++) k.box(mortar, [x, pot - .228 - j * .061, c], [.578, .009, .312]);
  }
  const n = k.pick(11, 7, 4);
  for (let j = 0; j < 4; j++) {
    if (i === 1 && j >= 2) continue;
    const a = x + .14 * (j - 1.5);
    k.tube(brick, [a, pot - .168, c], [a, pot, c], .064, .051, n);
    if (far) continue;
    k.tube('#dc6737', [a, pot - .041, c], [a, pot + .003, c], .064, .067, n);
    if (near) k.tube(iron, [a, pot + .002, c], [a, pot + .006, c], .045, .045, n);
  }
  k.both(s => {
    const end = z + half + .055, x = s * 1.032;
    k.path(iron, [[s * .733, eaves - .004, end], [x, eaves - .004, end], [x, 2.956, end], [x, 2.257, end]], .035);
    if (near) for (const y of [2.47, 2.931]) k.box(sill, [x, y, end], [.092, .029, .089]);
  });
}

// The front room stretches back as far as the driver's chair.
function sittingRoom(k: BodyKit) {
  if (k.lod) return;
  k.both(s => {
    const x = s * .884;
    k.box(sill, [x, 2.664, -2.231], [.039, .925, 2.18]);
    for (let j = 0; j < 13; j++) k.box(mortar, [x - s * .024, 2.855, -1.182 - j * .172], [.013, .542, .052]);
    k.box('wood', [x - s * .028, 2.412, -2.234], [.072, .397, 2.251]);
    k.box(brass, [x - s * .071, 2.598, -2.234], [.033, .038, 2.256]);
    const c = -2.789, a = .831 * s;
    k.box('wood', [a, 2.911, c], [.073, .368, .543], .018);
    k.box(sill, [.789 * s, 2.911, c], [.03, .314, .481]);
    if (s < 0) {
      k.tube(brass, [a, 2.905, c], [-.753, 2.905, c], .151);
      k.tube(paper, [a, 2.905, c], [-.739, 2.905, c], .132);
      for (let j = 0; j < 12; j++) {
        const t = j * Math.PI / 6;
        k.box(iron, [-.733, 2.905 + .112 * Math.cos(t), c + .112 * Math.sin(t)], [.014, .011, .011]);
      }
      k.path(iron, [[-.729, 2.966, c - .068], [-.729, 2.905, c], [-.729, 2.946, c + .029]], .011, 5);
    } else {
      k.box('primary', [.755, 2.906, c], [.045, .069, .337]);
      k.box('primary', [.755, 2.976, c - .03], [.045, .084, .129]);
      for (const d of [-.111, .111]) k.tube(iron, [.798, 2.831, c + d], [.72, 2.831, c + d], .063);
    }
  });
  k.box(sill, [0, 3.126, -2.254], [1.755, .049, 2.169]);
  k.box('wood', [0, 3.097, -2.85], [1.758, .047, .077]);
  k.box('wood', [0, 2.37, -3.252], [1.689, .125, .192], .018);
}

function lounge(k: BodyKit, end: number) {
  const near = !k.lod, tip = end - .193;
  sittingRoom(k);
  k.box(brick, [0, 2.298, end], [1.981, .212, .127]);
  k.box(sill, [0, 2.388, tip + .102], [1.877, .095, .366], .022);
  k.box('glass', [0, 2.779, tip], [1.651, .713, .02]);
  k.both(s => {
    k.box(brick, [s * .933, 2.798, end], [.129, .838, .118]);
    const p: V = [.848 * s, 2.79, tip + .092];
    k.rotate(p, [0, -1.182 * s, 0], () => k.box('glass', p, [.214, .743, .021]));
    k.box(sill, [.803 * s, 2.771, tip], [.069, .754, .069], near ? .009 : 0);
    k.box(sill, [.886 * s, 2.79, end - .032], [.074, .787, .081]);
  });
  k.box(sill, [0, 3.155, tip + .027], [1.908, .108, .338]);
  k.panel(brick, 'z', tip + .4, .977, [[-.967, 3.181], [.967, 3.181], [0, 3.612]]);
  k.both(s => {
    const p: V = [.518 * s, 3.416, tip + .426];
    k.rotate(p, [0, 0, -.385 * s], () => {
      k.box(slate, p, [1.135, .067, 1.298]);
      if (k.lod !== 2) {
        k.box(sill, [.518 * s, 3.384, tip - .213], [1.115, .079, .056]);
        for (let j = 0; j < 4; j++) k.box(slate, [s * (.12 + j * .245), 3.451, tip + .426], [.027, .021, 1.298]);
      }
    });
  });
  const n = k.pick(19, 10, 6);
  k.tube(sill, [0, 3.371, tip - .081], [0, 3.371, tip - .145], .138, .143, n);
  k.tube(glass, [0, 3.371, tip - .144], [0, 3.371, tip - .162], .104, .11, n);
  if (near) {
    k.box(sill, [0, 3.371, tip - .167], [.021, .231, .018]);
    k.box(sill, [0, 3.371, tip - .167], [.227, .02, .018]);
  }
}

const glass = '#233b42', paper = '#fff5dc';

function entrance(k: BodyKit, i: number, s: number) {
  const near = !k.lod, far = k.lod === 2, front = s > 0, { z, door } = homes[i];
  const c = z - .627, paint = front ? door : sill, x = 1.047 * s;
  k.box(sill, [1.019 * s, 2.536, c], [.108, .652, .532]);
  k.box(iron, [s * 1.063, 2.525, c], [.043, .613, .454]);
  const pin: V = [s * 1.084, 2.522, c - .202];
  k.rotate(pin, [0, i === 1 ? .293 * s : 0, 0], () => {
    k.box(paint, [s * 1.09, 2.509, c], [.053, .566, .409], near ? .011 : 0);
    if (far) return;
    if (front) {
      if (i === 1) k.box('wood', [1.119, 2.355, c], [.019, .237, .403]);
      for (const t of [-1, 1]) for (const y of [2.371, 2.649]) {
        const finish = i === 1 && y < 2.5 ? 'wood' : paint;
        k.dark(.67, () => k.box(finish, [1.127, y, c + .09 * t], [.009, .184, .146]));
        if (near) k.box(finish, [1.132, y, c + .09 * t], [.015, .15, .112], .004);
      }
      k.box(brass, [1.134, 2.504, c], [.029, .055, .187]);
      k.box(iron, [1.152, 2.503, c], [.009, .022, .15]);
      // One, two and three panes above the knockers pick out the neighbours.
      k.box(iron, [1.142, 2.695, c], [.022, .087, .279]);
      const w = .262 / (i + 1);
      for (let j = 0; j <= i; j++) k.box(paper, [1.157, 2.695, c + w * (j - i / 2)], [.012, .062, w - .016]);
      if (near) {
        k.hoop(brass, 'x', [1.143, 2.574, c], .034, .008, 9);
        k.oval(brass, [1.135, 2.608, c], [.022, .021, .019], 7);
      }
    } else {
      k.box(glass, [-1.118, 2.617, c], [.032, .264, .327]);
      for (const j of [-1, 1]) k.box(sill, [-1.14, 2.617, c + j * .057], [.019, .269, .016]);
      if (near) k.box(iron, [-1.129, 2.355, c], [.028, .136, .164]);
    }
    k.tube(brass, [s * 1.114, 2.527, c + .154], [s * 1.169, 2.527, c + .154], .025, .022, 6);
  });
  if (far) return;
  k.box(sill, [x, 2.844, c], [.193, .049, .627], near ? .009 : 0);
  k.box(i === 1 ? 'wood' : sill, [s * 1.103, 2.243, c], [.359, .059, .582], near ? .01 : 0);
  if (near && front) {
    k.box(iron, [s * 1.086, 2.618, c + .239], [.029, .089, .049]);
    k.tube(brass, [1.091, 2.646, c + .239], [1.109, 2.646, c + .239], .017, .017, 6);
  }
}

// Chamfer the returns of the bay. Even the most distant one keeps the dark glass and projecting roof.
function bay(k: BodyKit, s: number, z: number) {
  const near = !k.lod, far = k.lod === 2, c = z + .288;
  const course = (m: string, bottom: number, top: number, r: number, w: number) => {
    const row = (y: number): V[] => [[s * .981, y, c - s * w], [s * .981, y, c + s * w],
      [s * r, y, c + s * w * .677], [s * r, y, c - s * w * .677]];
    k.rail(m, [row(bottom), row(top)]);
  };
  course(sill, 2.245, 2.365, 1.257, .485);
  course(glass, 2.362, 2.753, 1.228, .439);
  course(slate, 2.746, 2.8, 1.303, .521);
  if (far) return;
  course(sill, 2.71, 2.748, 1.279, .493);
  course(sill, 2.337, 2.374, 1.291, .503);
  k.box('glass', [1.244 * s, 2.538, c], [.012, .345, .591]);
  k.box(sill, [s * 1.249, 2.584, c], [.035, .019, .622]);
  for (const a of [-1, 1]) {
    k.box(sill, [s * 1.226, 2.543, c + a * .301], [.049, .352, .042]);
    if (!near) continue;
    k.box(sill, [s * 1.245, 2.543, c + a * .156], [.041, .352, .021]);
    const p: V = [s * 1.108, 2.585, c + a * .373];
    k.rotate(p, [0, s * a * .517, 0], () => k.box(sill, p, [.282, .024, .042]));
  }
}

function sash(k: BodyKit, i: number, s: number, c: number, w: number) {
  const y = homes[i].eaves - .123, x = 1.021 * s;
  if (k.lod === 2) {
    k.box(sill, [x, y, c], [.063, .311, w + .064]);
    k.box(glass, [s * 1.059, y, c], [.024, .256, w]);
    return;
  }
  k.box(sill, [x, y, c], [.092, .309, w + .066]);
  k.box(glass, [s * 1.062, y, c], [.028, .253, w]);
  k.box('glass', [s * 1.091, y, c], [.012, .246, w - .012]);
  k.box(sill, [s * 1.103, y, c], [.02, .253, .018]);
  if (!k.lod) {
    k.box(sill, [s * 1.118, y + .027, c], [.029, .023, w]);
    k.box(sill, [s * 1.064, y - .159, c], [.182, .038, w + .137], .007);
    for (const a of [-1, 1]) k.box(paper, [s * 1.081, y, c + a * (w * .5 - .05)], [.01, .233, .079]);
  }
}

function front(k: BodyKit, i: number, s: number) {
  const x = wall * s, { z, eaves } = homes[i];
  k.panel(brick, 'x', x, .096, [[z - half, 2.209], [z + half, 2.209], [z + half, eaves], [z, eaves + rise], [z - half, eaves]]);
  const row = (y: number): V[] => [[1.001 * s, y, z + half * s], [1.001 * s, y, z - half * s]];
  bond(k, row(eaves), row(2.218), i > 0);
  if (i && k.lod !== 2) for (const d of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const a = d * (.378 - j * .055);
      k.box(brass, [s * 1.004, eaves + .032 + j * .064, z + a], [.017, .055, .119]);
    }
  }
  entrance(k, i, s); bay(k, s, z);
  sash(k, i, s, z - .623, .415); sash(k, i, s, z + .293, .673);
  const dial = (m: string, r: number, t: number) => k.tube(m, [x, eaves + .181, z], [s * t, eaves + .181, z], r, r, k.pick(16, 9, 5));
  if (k.lod !== 2) {
    dial(sill, .131, 1.067); dial(glass, .1, 1.077);
    if (!k.lod) {
      k.box(sill, [1.082 * s, eaves + .181, z], [.018, .191, .016]);
      k.box(sill, [1.082 * s, eaves + .181, z], [.018, .016, .191]);
    }
  }
}

const green = '#34713d', leaf = '#74a33c', pot = '#dc6737';

function boxTree(k: BodyKit, x: number, z: number, h: number) {
  const n = k.pick(11, 6, 4);
  k.tube(pot, [x, 2.247, z], [x, 2.393, z], .078, .105, n);
  if (!k.lod) k.tube(brick, [x, 2.36, z], [x, 2.389, z], .114, .117, 10);
  k.tube('wood', [x, 2.37, z], [x, h, z], .021, .019, 5);
  k.oval(green, [x, h, z], [.121, .151, .121], n);
  if (!k.lod) for (let j = 0; j < 10; j++) {
    const a = j * 2.4, y = j * .024 - .103, r = .119 * Math.sqrt(1 - y * y / .023);
    k.oval(leaf, [x + r * Math.sin(a), h + y, z + r * Math.cos(a)], [.028, .035, .03], 4, 2);
  }
}

function painter(k: BodyKit, z: number) {
  const p: V = [1.372, 2.27, z + .813], near = !k.lod;
  k.rotate(p, [0, -.055, .278], () => {
    for (const t of [-1, 1]) k.box('wood', [1.372, 2.772, p[2] + t * .142], [.048, 1.077, .043], near ? .009 : 0);
    const n = k.pick(6, 5, 3);
    for (let j = 0; j < n; j++) k.box('wood', [1.372, 2.382 + .814 * j / (n - 1), p[2]], [.046, .031, .288]);
    if (near) {
      k.box('secondary', [1.396, 3.168, p[2] + .142], [.012, .244, .049]);
      k.box('secondary', [1.396, 3.213, p[2] + .077], [.012, .037, .134]);
    }
  });
  if (k.lod === 2) return;
  const at: V = [1.269, 2.262, z - .118], [x, , a] = at;
  k.tube('metal_bright', at, [x, 2.474, a], .099, .107, 9);
  k.tube('secondary', [x, 2.332, a], [x, 2.421, a], .105, .109, 9);
  k.tube('secondary', [x, 2.473, a], [x, 2.481, a], .089, .09, 9);
  if (near) {
    k.path(iron, [[x, 2.436, a - .118], [x, 2.559, a - .083], [x, 2.578, a + .077], [x, 2.436, a + .118]], .009, 5);
    k.tube('wood', [x, 2.453, a], [x - .067, 2.701, a + .047], .021, .017);
    for (const d of [-.051, .018, .044]) k.box('secondary', [x + .099, 2.432, a + d], [.014, .11 + 1.2 * d, .023]);
  }
  const end = z - .993;
  for (let j = 0; j < 5; j++) {
    const y = 2.315 + j * .103;
    k.box(j < 2 ? 'secondary' : '#e2bf8e', [1.019, y, end], [.032, .091, .136], near ? .003 : 0);
  }
}

function bin(k: BodyKit, z: number) {
  const foot: V = [1.286, 2.252, z + .786], [x, , a] = foot, near = !k.lod;
  k.rotate(foot, [0, -.203, 0], () => {
    const rim = (y: number, w: number): V[] => [[x - w, y, a - w], [x - w, y, a + w], [x + w, y, a + w], [x + w, y, a - w]];
    k.rail('#205b42', [rim(2.301, .124), rim(2.709, .17)]);
    k.rotate([x - .172, 2.701, a], [0, 0, .164], () => k.box(green, [x, 2.73, a], [.402, .061, .375], near ? .018 : 0));
    k.both(s => k.tube(iron, [x - .078, 2.311, a + s * .115], [x - .078, 2.311, a + s * .16], .062, .062, k.pick(10, 6, 4)));
    if (k.lod === 2) return;
    k.box(iron, [x - .191, 2.747, a], [.041, .043, .313]);
    k.box(green, [x, 2.688, a], [.367, .044, .36]);
    if (near) for (const s of [-1, 0, 1]) k.box(green, [x + .154, 2.558, a + s * .104], [.018, .197, .023]);
  });
}

function twitch(k: BodyKit, s: number) {
  const x = s * 1.234, z = homes[0].z + .496;
  k.spring('lace' + s, [x, 2.69, z], { parent: 'house0', hz: 5.2, damping: .273, low: -.043, limit: .72,
    move: m => m.pass === s ? .663 : 0 }, () => {
    const n = k.pick(6, 3, 1);
    for (let j = 0; j < n; j++) {
      const a = j % 2;
      k.dark(a ? .715 : .96, () => k.box(paper, [x + s * a * .004, 2.548, z + ((j + .5) / n - .5) * .145], [.009, .302 - a * .009, .158 / n]));
    }
  });
}

// Three scraps of wallpaper and a scale mark just above each cab roof.
function heights(k: BodyKit) {
  k.box(sill, [0, 2.69, 3.374], [1.932, .981, .07]);
  k.sign('back', [0, 2.695, 3.416], [1.923, .928], '#efd795', p => {
    const pencil = '#352637', milk = '#fff9dc';
    p.box('#ffbda6', 0, 0, 24, 100);
    for (let j = 0; j < 6; j++) p.box('#ffe1be', j * 4, 0, 1.8, 100);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) {
      const x = 27 + 8 * i + 2 * (j % 2), y = 6 + 14 * j;
      for (let t = 0; t < 4; t++) p.disc(milk, x + 1.5 * Math.sin(1.57 * t), y + 3 * Math.cos(1.57 * t), 1.25, 2.47);
      p.disc('#ec875e', x, y, 1.25, 2.5);
    }
    p.box('#abe0bd', 56, 0, 44, 100);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) {
      const x = 60.5 + i * 8.68, y = 8 + j * 16.42;
      p.fill('#d9efbc', [x - 3.4, y], [x, y + 6.9], [x + 3.4, y], [x, y - 6.9]);
    }
    for (let j = 0; j < 3; j++) {
      const x = [12, 40, 78][j], w = 9.2 + j * 4.7, h = 5 + j * 4.6, y = 91 - h * 1.53, top = y - w * 2.63;
      p.line(pencil, 2.43, [x - w, top - 5], [x + w, top - 7]);
      p.line(pencil, 1.76, [x - w, top - 9], [x - w, top + 1]);
      p.line(pencil, 2.91, [x - w, y], [x - w * .968, y - w * 1.2], [x - w * .285, y - w * 1.201],
        [x - w * .27, top], [x + w * .33, top + .157], [x + w * .56, y - w * 1.27],
        [x + w, y - w * .9], [x + w, y], [x - w, y]);
      p.line(pencil, 2.21, [x - w * .237, y - w * 1.201], [x + w * .543, y - w * 1.232]);
      for (const s of [-1, 1]) {
        const a = x + s * w * .615;
        p.disc(pencil, a, 91 - h, h * .5, h); p.disc(milk, a, 91 - h, h * .25, h * .51);
        p.disc(pencil, a, 91 - h, h * .1, h * .221);
      }
    }
  });
  k.box('wood', [0, 2.246, 3.429], [1.967, .059, .081]);
}

function washing(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, z = 3.749;
  k.spring('end', [0, 2.707, 3.447], { parent: 'house2', lose: 8, toss: [-5.8, 2.2, 5], float: true,
    off: [[0, .118, 291, 43, .5, 'thump'], [.08, .15, 638, 194, .37, 'clack']] }, () => {
    k.box(brick, [0, 2.705, 3.433], [1.954, .986, .113]);
    bond(k, [[-.983, 3.184, 3.497], [.983, 3.184, 3.497]], [[-.983, 2.216, 3.497], [.983, 2.216, 3.497]], true);
    k.box(sill, [-.367, 2.719, 3.526], [.763, .634, .058]);
    k.box(glass, [-.367, 2.725, 3.565], [.688, .545, .035]);
    if (far) return;
    k.box('glass', [-.367, 2.725, 3.59], [.682, .54, .014]);
    k.box(sill, [-.367, 2.416, 3.539], [.889, .072, .19], .011);
    k.box(sill, [-.367, 2.765, 3.597], [.706, .028, .039]);
    k.box(sill, [-.367, 2.723, 3.597], [.033, .582, .039]);
    for (const a of [-.592, -.157]) {
      k.box(paper, [a, 2.726, 3.581], [.111, .539, .014]);
      if (near) k.box(sill, [a, 2.723, 3.597], [.023, .567, .033]);
    }
    for (let j = 0; j < 4; j++) {
      const a = j * .133;
      k.box('wood', [.307 + a, 2.582, 3.523], [.041, .714, .049]);
      k.box('wood', [.505, 2.353 + a, 3.56], [.667, .033, .031]);
    }
    for (let j = 0; j < (near ? 24 : 7); j++) {
      const a = j * 2.4, y = 2.313 + j * (near ? .026 : .084), x = .609 + .16 * Math.sin(a) - .125 * Math.sin(a * .25);
      k.oval(j % 4 ? green : 'primary', [x, y, 3.587], [.084, .081, .048], near ? 6 : 4, 3);
    }
  });
  k.reveal('end', () => heights(k));
  const y = 3.613, x = .181;
  k.spring('pants', [x, y, z], { parent: 'house2', axis: [0, 0, 1], rear: .682, flutter: .074, hz: 2.7,
    damping: .297, limit: .8, force: [.24, .134, .053] }, () => {
    const n = k.pick(12, 6, 4);
    // A dip at each leg, a rise between them, and a ripple across both.
    const row = (f: number) => Array.from({ length: n + 1 }, (_, j): V => {
      const t = 2 * j / n - 1, leg = Math.min(1, Math.abs(t * 5));
      return [x + t * (.298 + f * .055), y - f * (.242 + .202 * leg),
        z + f * (.045 + .035 * Math.sin(t * 7.4))];
    });
    k.drape([row(0), row(.55), row(1)], [.438, .268], '#c0203a', p => {
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) p.disc(paper, 5.5 + i * 16.85 + 4 * (j % 2), 24 + 28 * j, 4.63, 7.6);
      p.box(paper, 0, 0, 100, 10); p.box(paper, 0, 93, 100, 7);
    }, .014);
    k.both(s => k.box('wood', [x + s * .196, y + .017, z + .015], [.039, .112, .041]));
  });
}

function line(k: BodyKit) {
  const z = 3.749;
  k.both(s => {
    const x = s * .924;
    k.tube(iron, [x, 2.213, z], [x, 3.752, z], .031, .019, 6);
    k.tube(iron, [x, 2.312, z], [x, 2.232, 3.293], .025);
    k.box(iron, [x, 2.235, 3.622], [.097, .079, .393]);
    if (k.lod !== 2) k.oval(brass, [x, 3.759, z], [.041, .041, .041], 6);
  });
  k.path(paper, [[-.924, 3.699, z], [-.021, 3.613, z], [.384, 3.613, z], [.924, 3.699, z]], .012, 4);
}

function thief(k: BodyKit) {
  // A single striped sock from Five More Minutes, held by the toe.
  gull(k, [-.195, 3.646, .809], ([x, y, z]) => {
    k.box('primary', [x, y - .022, z - .041], [.045, .047, .124]);
    k.box('primary', [x, y - .097, z - .085], [.051, .148, .078]);
    if (k.lod !== 2) for (const d of [.085, .135]) k.box(paper, [x, y - d, z - .085], [.055, .025, .082]);
  }, { parent: 'house1', scale: .978 });
}

function house(k: BodyKit, i: number) {
  const { z } = homes[i];
  // Sit at the bay window, with the clock and the picture either side.
  k.spring('house' + i, [0, 2.229, z], { seatOffset: i ? undefined : [0, 0, 1.415],
    axis: [0, 0, 1], force: [.055, .017 * (1 - i), .023], limit: .067,
    hz: 1.73 + i * .43, damping: .314, delay: .24 * i, duration: .68, horn: i === 1 ? -.084 : .078 }, () => {
    roof(k, i);
    k.both(s => front(k, i, s));
    if (!i) {
      lounge(k, z - half);
      if (k.lod !== 2) for (const d of [-.958, -.223]) boxTree(k, 1.212, z + d, 2.526);
    } else if (i === 1) painter(k, z);
    else { bin(k, z); line(k); }
  });
}

function gate(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.both(s => {
    const x = s * .929, z = -3.788;
    k.box(brick, [x, 2.328, z], [.298, .68, .292]);
    k.box(sill, [x, 2.656, z], [.364, .093, .368], near ? .015 : 0);
    k.box(iron, [x, 2.723, z], [.249, .066, .245]);
    k.box('lamp_head', [x, 2.843, z], [.193, .204, .193], near ? .015 : 0);
    k.tube(iron, [x, 2.936, z], [x, 3.047, z], .213, .031, 4);
    if (!far) {
      k.oval(brass, [x, 3.052, z], [.031, .049, .031], 6);
      for (const dx of [-.092, .092]) for (const dz of [-.092, .092]) k.box(iron, [x + dx, 2.836, z + dz], [.022, .217, .022]);
      for (let j = 0; j < 5; j++) k.box(mortar, [x, 2.253 + j * .075, z], [.304, .009, .305]);
    }
    if (!far) boxTree(k, s * 1.146, -3.473, 2.588);
    const n = k.pick(8, 6, 4), line: V[] = [];
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), a = (.029 + .738 * f) * s, y = 2.432 + .056 * Math.cos(Math.PI * f);
      const p: V = [a, y, z];
      k.tube(iron, [a, 2.234, z], p, .019, .019, k.pick(7, 5, 4));
      line.push([a, y - .054, z]);
      if (!far) k.tube(brass, p, [a, y + .048, z], .036, .004, 6);
    }
    if (!far) k.path(iron, line, .021);
    k.box(iron, [s * .408, 2.294, z], [.803, .034, .04]);
    if (near) {
      k.hoop(brass, 'z', [.103 * s, 2.369, z - .009], .051, .011, 11);
      k.box(brass, [s * .023, 2.348, z - .031], [.049, .093, .02]);
    }
  });
  k.box(sill, [0, 2.156, -3.629], [2.423, .146, .775], .024);
  k.box(slate, [0, 2.074, -3.963], [1.773, .104, .328], .021);
  if (!k.lod) k.box(sill, [0, 2.022, -4.055], [1.994, .084, .32], .014);
}

// The boards rattle on their bolts as the tyres come down.
const clatter = [[0, .069, 446, 68, .47, 'clack'], [.037, .091, 228, 109, .31, 'thump'],
  [.078, .077, 912, 201, .29, 'clack'], [.085, .131, 1667, 1521, .24, 'ring']] as const;

// A slice of the front lawn came with it. Break the edge into sods and leave the roots dangling.
function turf(k: BodyKit, s: number, x: number) {
  const soil = '#653725', n = k.pick(13, 8, 5), far = k.lod === 2;
  const rim = (y: number, r: number, torn = 0) => Array.from({ length: n }, (_, i): V => {
    const a = i * Math.PI * 2 / n, d = r * (.94 + .09 * Math.sin(5 * a));
    return [x + .181 * d * Math.sin(a), y + .023 * Math.sin(3 * a) + torn * Math.cos(5 * a), .232 * d * Math.cos(a)];
  });
  const hem = rim(.894, .728, .065), top = rim(1.079, 1);
  k.rail(soil, [rim(.842, .431), hem, top]);
  k.rail(green, [top, rim(1.142, 1.025)]);
  if (!far) top.forEach(([u, y, v], i) => {
    k.tube(i % 2 ? leaf : green, [u, y + .03, v], [u + .014 * s, y + .139 + .043 * Math.sin(i), v - .051], .031, .002, 4);
    if (!k.lod) {
      k.tube(leaf, [u, y + .044, v], [u - .014, y + .13, v + .034], .023, .002, 4);
      const [a, b, c] = hem[i];
      k.path(i % 3 ? soil : 'wood', [[a, b + .061, c], [a + .024, b - .028, c], [a, b - .098, c + .037]], .013, 4, .003);
      if (i % 2) k.dark(.78 + .017 * i, () => k.oval(soil, [a, b + .044, c], [.039, .059, .037], 4, 2));
    }
  });
  const bud: V = [1.556 * s, 1.294, -.208];
  k.path(leaf, [[s * 1.464, 1.115, -.078], [s * 1.516, 1.19, -.172], bud], .015, 5, .009);
  if (!far) k.tube(green, [s * 1.502, 1.171, -.157], [s * 1.543, 1.195, -.259], .034, .003, 5);
  if (far) k.oval(paper, bud, [.023, .09, .09], 5, 3);
  else for (let i = 0; i < 8; i++) {
    k.rotate(bud, [i * Math.PI / 4, 0, 0], () =>
      k.oval(paper, [bud[0], bud[1] + .057, bud[2]], [.014, .044, .022], k.lod ? 4 : 6, k.lod ? 2 : 3));
  }
  k.oval(brass, [s * 1.567, bud[1], bud[2]], [.031, .037, .037], k.pick(8, 6, 4), 3);
}

function sale(k: BodyKit, s: number) {
  const near = !k.lod, far = k.lod === 2, x = 1.387 * s, post = .135;
  k.rail(paper, [1.083, 2.894].map(y => {
    const p = (u: number, v: number): V => [x + .068 * u, y + (y > 2 ? v * .048 : 0), post + .068 * v];
    return [p(-1, -1), p(-1, 1), p(1, 1), p(1, -1)];
  }));
  turf(k, s, x);
  for (const y of [1.315, 2.132]) {
    k.box(iron, [x, y, post], [.148, .078, .187]);
    if (!far) k.box('metal_bright', [x, y, post + .094], [.085, .059, .025]);
  }
  k.tube(iron, [s * .747, 2.135, post], [x, 1.315, post], .037, .037, 5);
  // Chips down the edges of the whitewash.
  if (near) for (const h of [1.143, 1.426, 2.627, 2.738]) {
    const b = post + (h < 2 ? .045 : -.045);
    k.tube('wood', [s * 1.454, h, b], [s * 1.455, h + .106, b + .004], .012, .002, 4);
  }

  // Stop the loose end after 106 mm of travel to keep it within the tyres’ width.
  const pin: V = [s * 1.465, 2.172, post];
  k.spring('board' + s, pin, { axis: [0, -s, 0], hz: 4.8, damping: .251, low: -.023, limit: .037,
    force: [.012 * s, .016, .006], wind: .013, flutter: .016, move: m => .0024 * Math.sin(8 * m.time + s) }, () => {
    const y = 2.241, z = -1.361;
    k.rotate([0, y, z], [.049, 0, 0], () => {
      k.box(paper, [s * 1.485, y, -1.257], [.049, .818, 2.923], near ? .008 : 0);
      k.name(face(s), [s * 1.514, y, z], [2.68, .78], 'movinghouse', '#17294b');
      if (!far) for (const h of [1.984, 2.482]) {
        k.tube(iron, [s * 1.428, h, post], [s * 1.519, h, post], .048, .048, 8);
        k.tube('metal_bright', [s * 1.511, h, post], [s * 1.549, h, post], .036, .032, 6);
      }
      const slip: V = [s * 1.535, 1.674, .062];
      k.rotate(slip, [-.46, 0, 0], () => {
        k.box(paper, slip, [.059, .329, .523], near ? .012 : 0);
        k.number(face(s), [s * 1.57, slip[1], slip[2]], .404);
        if (!far) k.tube(iron, [s * 1.496, 1.81, .218], [s * 1.582, 1.81, .218], .013, .017, 6);
      });
    });
  });
}

function road(k: BodyKit) {
  k.box(iron, [0, 2.159, .05], [2.628, .118, 6.998], .025);
  k.both(s => {
    k.box(sill, [s * 1.229, 2.146, .056], [.169, .214, 7.005], .016);
    if (!k.lod) for (let j = 0; j < 4; j++) k.box(iron, [s * .867, 2.062, -2.914 + 1.971 * j], [.483, .068, .124], .014);
    k.box('lamp_tail', [s * .829, 2.097, 3.582], [.217, .08, .089]);
    k.box('lamp_brake', [s * .829, 2.19, 3.582], [.217, .08, .089]);
    if (k.lod !== 2) {
      k.box('lamp_indicator', [s * 1.019, 2.142, 3.595], [.096, .169, .073], .012);
      k.box('lamp_indicator', [s * 1.043, 2.153, -4.016], [.213, .077, .037], .007);
      k.box('lamp_reverse', [s * .599, 2.168, 3.589], [.146, .102, .054], .009);
    }
  });
  k.box(iron, [0, 2.154, 3.535], [2.219, .217, .135]);
  if (!k.lod) {
    k.box(sill, [0, 2.258, 3.529], [1.806, .033, .164]);
    k.box(slate, [0, 2.056, 3.674], [1.848, .045, .186], .017);
  }
  if (k.lod !== 2) {
    k.box('metal_bright', [0, 2.157, 3.62], [.234, .145, .047], .014);
    k.tube(iron, [0, 2.18, 3.628], [0, 2.18, 3.683], .024, .024, 6);
    k.hoop(brass, 'z', [0, 2.125, 3.671], .062, .016, 9);
  }
  k.outside(() => gate(k));
}

export default {
  id: 'movinghouse', name, frames: ['sixpence'],
  line: 'The neighbours come with it.',
  paint: ['#da2119', '#008481', '#eba91f'],
  landing: v => v >= 3 ? clatter : undefined,
  horn: [[0, .046, 308, 201, .3, 'clack'], [.011, .514, 1374, 1371, .77, 'ring'], [.018, .376, 2196, 2188, .18, 'ring'],
    [.419, .074, 286, 192, .44, 'clack'], [.426, .654, 882, 876, .83, 'ring'],
    [.934, .367, 118, 117, .73, 'horn'], [.951, .37, 187, 167, .27, 'noise'], [1.311, .076, 248, 78, .49, 'clack']],
  draw(k) {
    road(k);
    homes.forEach((_, i) => house(k, i));
    k.both(s => twitch(k, s));
    washing(k); thief(k);
    k.both(s => sale(k, s));
  },
} satisfies Body;
