/** Five More Minutes. A high brass bed with an alarm on the offside. */
import type { Body, BodyKit, Pair, Sign, Step, V } from '../body.ts';
import { add, cross, normal, sub, tau } from '../kit.ts';
import { cloth, fold, stitch, strip } from '../cloth.ts';
import { gull } from '../gull.ts';

const brass = 'bronze', gold = '#f5bb46', sock = '#116249', cream = '#fff8dc';
const peach = '#f8b57d', navy = '#21315b', blue = '#407ebb', berry = '#b7193e', clip = 14;
const arch = (z: number) => 3.34 + .32 * Math.cos(z * 1.19) ** 2;

/** Forty pieces of the same square. A hot diagonal eats into the cold squares in front of it. */
function patchwork(p: Sign) {
  const fire = ['#ad1837', '#dc2715', '#eb6f1f', '#f99d28'], cool = [navy, '#227e88', '#593876', '#2c678b'];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) {
    const x = i * 12.5, y = j * 20, d = i < 4 ? i : 7 - i, seed = (i * 3 + j * 5 + j * i) % 7;
    const hot = j >= [1, 2, 3, 2][d], hue = hot ? (j + d) % 3 : (seed + j) % 4;
    const field = (hot ? fire : cool)[hue], ink = hot ? '#ffe27b' : '#ffc9bd';
    const spot = (a: number, b: number): Pair => [x + a * 12.5, y + b * 20];
    p.box(field, x + .24, y + .36, 12.02, 19.28);
    if (hot) {
      const flame = (a: number, b: number) => spot(i < 4 ? a : 1 - a, b);
      p.fill(fire[hue + 1], flame(.05, .96), flame(.33, .57), flame(.19, .24), flame(.64, .44),
        flame(.79, .036), flame(.94, .54), flame(.85, .83), flame(.96, .96));
      p.fill(ink, flame(.24, .96), flame(.56, .69), flame(.497, .51), flame(.76, .669), flame(.82, .96));
    } else if (seed % 3 === 0) {
      for (let a = 1; a < 5; a++) p.box(ink, x + 2.5 * a, y + .4, .45, 19.2);
    } else if (seed % 3 === 1) {
      p.disc(cream, x + 6.2, y + 10, 3.48, 5.56);
      p.disc(field, x + 7.6, y + 8, 3.09, 4.94);
    } else {
      p.fill(ink, ...Array.from({ length: 8 }, (_, n) => {
        const t = n * tau / 8, r = n % 2 ? .13 : .41;
        return spot(.5 + r * Math.cos(t), .5 + r * Math.sin(t));
      }));
    }
    for (let a = 0; a < 6; a++) {
      p.box(cream, x + .59 + 1.96 * a, y + 1, .98, .29);
      p.box(cream, x + .63, y + 1.9 + 3 * a, .2, 1.54);
    }
  }
  for (const y of [0, 97.8]) {
    p.box(cream, 0, y, 100, 2.2);
    stitch(p, berry, y + 1, 62, .4);
  }
}

function quilt(k: BodyKit) {
  const cuts = k.pick(4, 2, 1), across = 8 * cuts, along = 5 * cuts;
  const spot = (u: number, v: number): V => {
    const edge = Math.abs(2 * u - 1), f = fold(v, edge, 5);
    const x = Math.cos(u * Math.PI), y = Math.sin(u * Math.PI) ** .82;
    const z = 1.61 - 3.32 * f.along + .101 * Math.cos(3 * u * Math.PI);
    const puff = .124 * Math.abs(Math.sin(8 * Math.PI * u) * Math.sin(5 * Math.PI * v)) ** .6;
    const cut = Math.max(x, 0) ** 2 * Math.exp(-1.95 * (z + .739) ** 2);
    return [(1.309 - .504 * cut + puff + .153 * f.lift) * x,
      2.413 + (.785 + .404 * Math.sin(v * Math.PI) + puff) * y - .18 * f.lift, z];
  };
  k.spring('quilt', [0, 2.453, -1.627], { axis: [-1, 0, 0], lose: clip, toss: [-4.7, 6, 3.7], float: true, force: [0, .04, 0],
    wind: .018, flutter: .034, horn: .178, low: -.025, limit: .296, hz: 2.8, damping: .36,
    move: m => Math.min(.28, m.air * 1.33) + .012 * Math.sin(3.8 * m.time), off: [[0, .48, 912, 68, .38, 'noise']] }, () => {
    k.drape(cloth(across, along, spot), [1.2, .84], '#4e2135', patchwork, .066);
    if (k.lod < 2) {
      for (const i of [0, 1]) {
        k.path(cream, Array.from({ length: across + 1 }, (_, j) => spot(j / across, i)), .032);
        k.path(gold, Array.from({ length: along + 1 }, (_, j) => spot(i, j / along)), .027);
      }
      // Inside the opening the navy lining comes back to the cream cord.
      k.drape(cloth(across, 2, (u, v) => add(spot(u, .885 + .111 * v),
        [-.089 * Math.cos(Math.PI * u), -.092 * Math.sin(Math.PI * u), 0])), [.68, .11], navy, p => stitch(p, cream, 76, 38), .018);
      strip(k, cream, across, (u, a) => add(spot(u, .071 * a), [.027 * Math.cos(Math.PI * u), .044 * Math.sin(Math.PI * u), 0]), [0, -.057, .014]);
    }
  });
}

function bed(k: BodyKit) {
  const n = k.pick(14, 8, 5), near = k.lod === 0;
  k.deck('primary', 2.56, false);
  // Room between the two mattresses for the driver.
  for (const [at, len] of [[-1.655, 1.98], [1.394, 2.49]]) k.box(cream, [0, 2.27, at], [2.62, .27, len], near ? .112 : 0);
  k.both(s => {
    const x = s * 1.32;
    k.box(cream, [s * .806, 2.27, -.26], [1.003, .27, .89]);
    for (const [z, top] of [[-2.8, 2.89], [2.72, 3.42]]) {
      k.tube(brass, [x, 2.05, z], [x, top, z], .069, .069, n);
      k.oval(gold, [x, top, z], [.132, .143, .132], n);
      if (k.lod < 2) {
        for (const y of [2.112, 2.42, top - .154]) k.tube(gold, [x, y - .031, z], [x, y + .031, z], .084, .107, n);
        k.tube(brass, [x, top + .11, z], [x, top + .177, z], .059, .017, n);
      }
    }
    for (const y of [2.067, 2.414]) k.tube(brass, [x, y, -2.8], [x, y, 2.72], .039, .039, n);
    k.box('primary', [x, 2.24, -.037], [.112, .338, 5.49]);
    if (near) for (let j = 0; j < 12; j++) {
      const z = -2.53 + j * .46;
      k.tube(gold, [x, 2.234, z], [1.39 * s, 2.234, z], .037, .036, 7);
    }
  });
  k.box('primary', [0, 2.245, -2.777], [2.62, .348, .089]);
  for (const y of [2.097, 2.443]) k.tube(gold, [-1.344, y, -2.802], [1.344, y, -2.802], .048);
  for (let i = -4; i <= 4; i++) {
    const x = i * .188;
    k.tube(brass, [x, 2.1, -2.84], [x, 2.446, -2.84], .043, .043, n);
    if (k.lod < 2) k.oval(gold, [x, 2.287, -2.841], [.065, .108, .064], k.pick(9, 6, 4), 4);
  }
  k.box('primary', [0, 2.717, 2.72], [2.67, 1.217, .156], near ? .066 : 0);
  const m = k.pick(18, 12, 6);
  const arc = Array.from({ length: m + 1 }, (_, j): V => {
    const x = 2.64 * j / m - 1.32;
    return [x, arch(x), 2.72];
  });
  k.rail('primary', arc.map(([x, y]) => [[x, 3.25, 2.65], [x, y, 2.65], [x, y, 2.79], [x, 3.25, 2.79]]));
  k.path(gold, arc, .058);
  if (k.lod === 2) {
    for (let i = -1; i <= 1; i++) k.oval(gold, [.652 * i, 2.94, 2.802], [.085, .085, .035], n, 3);
  } else {
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
      const x = .45 * i + .13 * j, y = 2.905 + .264 * j;
      k.oval(gold, [x, y, 2.8], [.043, .043, .018], n, 4);
      if (near) for (const s of [-1, 1]) k.tube(berry, [x - .15, y - .12 * s, 2.798], [x + .15, y + .12 * s, 2.798], .009, .009, 4);
    }
  }
  k.lights(-2.854, 2.815, 2.269, 1.029, false);
  k.plate('front', [0, 2.253, -2.919], '6 59 AM', .717);
  k.plate('back', [0, 2.251, 2.813], '6 59 AM', .81);
  k.both(s => {
    const side = s === 1 ? 'right' : 'left';
    k.number(side, [1.399 * s, 2.24, -2.357], .433, navy);
    k.sign(side, [1.399 * s, 2.238, -.69], [2.498, .349], navy, p => {
      for (const y of [6, 94]) stitch(p, gold, y, 28, .555);
      const left = s < 0;
      p.text(cream, left ? 'RISE AND GRIND' : '(NOT YET)', left ? 4 : 16, 21, left ? 92 : 68, 58, .08, 1.82);
    });
  });
}

/** Flannel cut on the straight grain. The stripe follows the bend at the wrist. */
function flannel(k: BodyKit, sections: [x: number, y: number, z: number, radius: number][], guide: V) {
  const rings = sections.map(([x, y, z]): V => [x, y, z]);
  const rows = rings.map((at, j) => {
    const d = normal(sub(rings[Math.min(rings.length - 1, j + 1)], rings[Math.max(0, j - 1)]));
    const n = normal(cross(d, guide)), b = cross(n, d), r = sections[j][3], m = k.pick(18, 10, 6);
    return Array.from({ length: m + 1 }, (_, i) => add(add(at, n, r * Math.cos(i * tau / m)), b, r * Math.sin(i * tau / m)));
  });
  k.drape(rows, [.563, .35], blue, p => {
    for (let a = 0; a < 10; a++) {
      p.box(cream, a * 10, 0, 3.67, 100);
      p.box(navy, a * 10 + 5, 0, 1.35, 100);
    }
    p.box(navy, 0, 85, 100, 15);
    for (const y of [88, 96]) stitch(p, cream, y, 22, 1.23);
  }, .025);
}

function sleeper(k: BodyKit) {
  const n = k.pick(18, 11, 6), m = k.pick(10, 7, 5);
  k.loft(cream, [[1.291, 2.62, 2.79, 1.051, .08], [1.46, 2.43, 2.979, 1.256, .205],
    [1.93, 2.371, 3.045, 1.213, .297], [2.407, 2.43, 2.994, 1.248, .22], [2.601, 2.694, 2.788, 1.033, .041]]);
  if (!k.lod) k.both(s => {
    k.path(blue, [[s * .871, 2.694, 1.29], [s * 1.071, 2.698, 1.287], [s * 1.264, 2.701, 1.466],
      [s * 1.232, 2.707, 1.96], [s * 1.263, 2.71, 2.424], [s * 1.031, 2.741, 2.607], [s * .878, 2.711, 2.607]], .014, 5);
  });
  k.oval(peach, [0, 3.112, 1.963], [.646, .556, .596], n);
  // Pull the brim right down, leave barely a chin above the turned-down quilt.
  flannel(k, [[0, 3.066, 1.938, .688], [0, 3.288, 1.954, .68], [.067, 3.446, 1.964, .553],
    [.347, 3.56, 1.969, .343], [.706, 3.604, 1.948, .206], [.954, 3.538, 1.938, .148],
    [1.051, 3.288, 1.908, .066]], [0, 0, 1]);
  k.tube(navy, [0, 3.064, 1.938], [0, 3.214, 1.938], .698, .7, n);
  k.tube(cream, [0, 3.071, 1.938], [0, 3.108, 1.938], .704, .704, n);
  k.oval(cream, [1.061, 3.205, 1.902], [.174, .188, .177], m);
  // The crumpled sides of the flannel stay on the bed when the quilt flies away.
  k.both(s => {
    const wide = s < 0 ? .967 : .803;
    k.drape(cloth(k.pick(12, 6, 4), k.pick(6, 4, 3), (u, v) => {
      const z = .161 - 2.84 * s * (u - .5), r = Math.sin(Math.PI * u);
      const w = wide * (.875 + r * .125) + .051 * Math.sin(5 * Math.PI * u);
      return [s * w * (.641 + .375 * Math.sin(v * 2.238)), 3.195 - .824 * v ** 1.42 - .153 * (1 - r), z];
    }), [.476, .188], blue, p => {
      for (let i = 0; i < 13; i++) p.box(cream, i * 7.7, 0, 2.81, 100);
      p.box(navy, 0, 86, 100, 14);
      stitch(p, cream, 92, 24, 1.28);
    }, .05);
  });
  // One limp arm hangs over the bed. The other has work to do.
  flannel(k, [[-.47, 2.908, 1.423, .237], [-1.185, 2.96, 1.21, .25],
    [-1.413, 2.857, 1.127, .228], [-1.491, 2.692, 1.099, .206], [-1.514, 2.517, 1.093, .172]], [0, 0, 1]);
  flannel(k, [[.45, 2.965, 1.487, .249], [1.143, 3.037, 1.255, .225],
    [1.36, 3.046, 1.027, .214], [1.349, 3.173, .897, .18]], [0, 1, 0]);
  const hand = (x: number, y: number, z: number) => {
    k.oval(peach, [x, y, z - (k.lod === 2 ? .071 : 0)], [.184, .1, k.lod === 2 ? .243 : .187], m);
    if (k.lod === 2) return;
    for (let i = 0; i < 4; i++) {
      const a = x + i * .079 - .118, tip: V = [a, y - .048, z - .278 + .018 * (i - 2) ** 2];
      k.tube(peach, [a, y, z - .063], tip, .054, .044, m);
      k.oval(peach, tip, [.044, .046, .044], m, 3);
    }
    k.oval(peach, [x - .167, y - .045, z - .023], [.072, .06, .125], m, 4);
  };
  const elbow: V = [-1.507, 2.538, 1.097];
  k.rotate(elbow, [-1.56, -1.47, -.06], () => hand(-1.507, 2.538, .913));
  k.spring('swat', [1.345, 3.067, 1.019], {
    hz: 7, damping: .82, limit: .62, low: -.07, duration: .91, hop: [0, .195, -.325],
    move: m => {
      if (!m.horn) return .012 * Math.sin(3.8 * m.time);
      const up = Math.sin(Math.PI * m.horn);
      return .57 * up - (m.toots && !(m.toots % 2) ? .47 : .229) * up ** 6;
    },
  }, () => {
    k.oval(blue, [1.344, 3.069, 1.01], [.217, .225, .226], m);
    flannel(k, [[1.344, 3.065, 1.015, .226], [1.359, 3.219, .773, .215],
      [1.369, 3.322, .526, .212], [1.368, 3.458, .203, .154]], [1, 0, 0]);
    hand(1.362, 3.516, .104);
  });
}

function socks(k: BodyKit) {
  const n = k.pick(14, 9, 6);
  k.both(s => {
    const a: V = [.831 * s, 2.565, -2.31], turn: V = [.069 - .203 * s, 0, .042 - s * .304];
    k.tube(sock, [.737 * s, 2.623, -1.02], a, .251, .257, n);
    if (k.lod < 2) for (let j = 0; j < 5; j++) {
      const z = -1.719 - j * .06, x = (.788 + j * .005) * s;
      k.tube(j === 3 ? cream : sock, [x, 2.589, z], [x, 2.589, z - .059], .27, .264, n);
    }
    k.oval(sock, a, [.268, .274, .273], n);
    k.rotate(a, turn, () => {
      const at = (y: number, z: number, x = 0) => add(a, [x, y, z]);
      k.tube(sock, a, at(.716, .058), .245, .35, n);
      k.oval(sock, at(.704, .058), [.35, .28, .348], n);
      if (k.lod < 2) {
        for (const [y, r] of [[.419, .318], [.507, .33]]) {
          k.tube(cream, at(y, .038), at(y + .047, .042), r, r + .005, n);
        }
        k.oval('verdigris', at(.02, -.138), [.242, .178, .149], n, 4);
      }
      if (k.lod === 2) k.tube(cream, at(.438, .038), at(.522, .043), .326, .34, n);
      if (s < 0) return;
      const hole = at(.868, -.102, -.138);
      k.rotate(hole, [-.87, .3, -.27], () => {
        k.oval(navy, hole, [.174, .048, .167], n, 3);
        if (k.lod < 2) {
          k.hoop('verdigris', 'y', hole, .171, .03, n);
          if (!k.lod) for (let i = 0; i < 13; i++) {
            const t = i * tau / 13, dir: V = [Math.cos(t), 0, Math.sin(t)];
            k.tube(cream, add(hole, dir, .192), add(add(hole, dir, .151), [0, .038, 0]), .008, .008, 4);
          }
        }
        k.spring('toe', hole, { axis: [0, 0, 1], hz: 5, damping: .52, limit: .44, rear: .386,
          move: m => m.speed < .35 ? .23 * Math.sin(8.1 * m.time) : 0 }, () => {
          k.oval(peach, add(hole, [0, .091, 0]), [.131, .19, .143], n);
          if (k.lod < 2) k.oval('#ffd6ac', add(hole, [0, .16, -.12]), [.086, .076, .027], n, 4);
        });
      });
    });
  });
}

function alarm(k: BodyKit) {
  const n = k.pick(30, 18, 10), m = k.pick(13, 8, 5), dial: V = [1.254, 3.117, -.716];
  const p = (x: number, y: number, z = 0): V => add(dial, [x, y, z]);
  k.spring('alarm', p(0, -.715), { axis: [.854, 0, -.52], force: [.014, 0, .078], flutter: .052, limit: .104, hz: 8, damping: .33,
    low: -.139, stop: [[0, .065, 445, 130, .34, 'clack']],
    move: m => {
      if (m.horn < .31) return .075 * Math.sin(49 * m.horn);
      return m.toots && !(m.toots % 2) && m.horn > .462 && m.horn < .594 ? -.192 : 0;
    } }, () => {
    if (k.lod < 2) {
      const count = k.pick(41, 22, 12);
      k.path('metal_bright', Array.from({ length: count + 1 }, (_, i) => {
        const t = i / count, a = 3 * tau * t;
        return p(.114 * Math.cos(a), -.73 + t * .257, .114 * Math.sin(a));
      }), .019, 5);
    } else k.tube(brass, p(0, -.77), p(0, -.483), .072);
    k.rotate(dial, [0, -1.024, 0], () => {
      k.tube('primary', p(0, 0, .147), p(0, 0, -.109), .495, .531, n);
      k.tube('lamp_head', p(0, 0, -.109), p(0, 0, -.124), .48, .477, n);
      k.both(s => {
        const bell = p(.324 * s, .518);
        k.rotate(bell, [0, 0, -.55 * s], () => {
          k.tube(brass, add(bell, [0, -.224, 0]), bell, .043);
          k.oval(gold, bell, [.223, .138, .167], m);
          if (k.lod < 2) k.tube(brass, add(bell, [0, -.047, 0]), bell, .224, .227, m);
        });
      });
      k.tube(brass, p(.324, .603), p(.324, .68), .032);
      k.tube(berry, p(.324, .646), p(.324, .688), .083, .081, m);
      if (k.lod === 2) {
        k.tube(gold, p(0, 0, -.105), p(0, 0, -.117), .524, .51, n);
        for (let i = 0; i < 4; i++) k.rotate(dial, [0, 0, i * tau / 4], () => k.box(navy, p(0, .395, -.132), [.048, .116, .019]));
      } else {
        k.hoop(gold, 'z', p(0, 0, -.125), .492, .041, n);
        k.hoop(brass, 'z', p(0, .578), .153, .021, n / 2);
        k.sign('front', p(-.206, -.103, -.127), [.29, .138], navy, pen => pen.text(gold, '6:59', 8, 18, 84, 64, 0, 1.86));
        k.tube(brass, p(0, 0, .139), p(0, 0, .221), .042, .029, m);
        if (!k.lod) for (const s of [-1, 1]) k.hoop(gold, 'z', p(.067 * s, 0, .218), .058, .014, 12);
        for (let i = 0; i < 60; i++) {
          const hour = i % 5 === 0;
          if (k.lod && !hour) continue;
          const a = tau * i / 60;
          k.rotate(dial, [0, 0, a], () => k.box(navy, p(0, hour ? .39 : .435, -.132), [hour ? .034 : .009, hour ? .117 : .027, .013]));
        }
      }
      for (const [t, len, r] of [[419 / 720, .253, .036], [59 / 60, .373, .019]]) {
        k.tube(navy, p(0, 0, -.149), p(-len * Math.sin(tau * t), len * Math.cos(tau * t), -.149), r, .014, 5);
      }
      k.oval(berry, p(0, 0, -.169), [.051, .051, .031], m, 4);
    });
  });

  // A dark cover sits over a second, luminous shade. A quarter-turn throws it back.
  const lamp: V = [-1.39, 3.57, 2.155];
  const base = add(lamp, [0, -.198, 0]);
  k.tube(brass, [-1.39, 2.337, 2.155], lamp, .041, .039, m);
  k.tube(gold, [-1.39, 2.34, 2.155], [-1.39, 2.528, 2.155], .113, .054, m);
  if (!k.lod) {
    k.tube(brass, [-1.497, 3.437, 2.112], [-1.497, 3.104, 2.112], .009);
    k.oval(gold, [-1.497, 3.104, 2.112], [.038, .062, .038], m);
  }
  k.tube('lamp_head', base, add(lamp, [0, .118, 0]), .228, .129, m);
  k.spring('shade', add(lamp, [0, -.2, .238]), { low: 0, limit: 1.72, hz: 8, damping: .78,
    move: m => m.horn > .028 && m.horn < .724 ? 1.72 : 0 }, () => {
    if (!k.lod) for (let j = 0; j < 14; j++) {
      const u: V = [Math.cos(j * tau / 14), 0, Math.sin(j * tau / 14)];
      k.tube(gold, add(base, u, .245), add(add(lamp, [0, .117, 0]), u, .153), .006, .004, 4);
    }
    k.tube('primary', add(base, [0, -.01, 0]), add(lamp, [0, .129, 0]), .247, .148, m);
    k.tube(gold, add(base, [0, -.009, 0]), add(base, [0, .025, 0]), .26, .248, m);
  });
}

function feather(k: BodyKit, root: V, s: number, r: number, ink = cream) {
  const q = (x: number, y: number, z: number): V => add(root, [r * s * x, r * y, r * z]);
  k.rotate(root, [0, .27 * s, .63 * s], () => {
    k.oval(ink, q(0, .312, 0), [r * .11, r * .252, r * .042], k.pick(10, 7, 4), k.pick(5, 4, 2));
    if (k.lod === 2) return;
    k.tube(gold, q(0, 0, -.031), q(0, .493, -.042), r * .011, r * .005, 5);
    if (!k.lod) for (const side of [-1, 1]) for (let a = 0; a < 4; a++) {
      k.tube(ink, q(.029 * side, .144 + .078 * a, 0), q(.146 * side, .22 + .081 * a, 0), r * .039, .002, 4);
    }
  });
}

function stuffing(k: BodyKit) {
  // Five pairs spread like a fan. Keep them inside the quilt until a hard knock.
  for (let i = -2; i <= 2; i++) {
    const x = .271 * i;
    k.spring('down' + i, [x, 2.984, .548], {
      lose: clip, toss: [2.53 * i, 7.9 - .691 * i * i, 1.72 - 1.65 * Math.cos(3 * i)], float: true,
    }, () => k.both(s => feather(k, [x - .19 * s, 2.834, .548 + .274 * s], s, .846 + .099 * i * s)));
  }
  k.reveal('quilt', () => {
    const n = k.pick(12, 7, 5), red = '#df402d';
    k.loft(blue, [[-1.284, 3.018, 3.187, .566, .077], [-.825, 3.011, 3.281, .758, .117],
      [.309, 3.068, 3.281, .836, .099], [1.21, 2.509, 3.242, .976, .345], [1.65, 2.478, 3.16, .784, .329]]);
    // Rubber bottle with broad shoulders and a filling screw.
    k.loft(red, [[-1.07, 3.314, 3.503, .188, .079], [-.933, 3.245, 3.598, .32, .119],
      [-.836, 3.214, 3.664, .556, .17], [-.692, 3.212, 3.709, .658, .192],
      [.872, 3.222, 3.683, .692, .201], [1.074, 3.219, 3.631, .587, .171], [1.168, 3.267, 3.572, .397, .148]]);
    k.tube(red, [0, 3.421, -1.269], [0, 3.421, -1.008], .262, .152, n);
    k.tube('metal_bright', [0, 3.421, -1.35], [0, 3.421, -1.266], .119, .172, n);
    if (k.lod < 2) for (let j = -4; j <= 4; j++) {
      const x = .095 * j;
      k.tube(berry, [x, 3.699, -.694], [x, 3.675, .917], .018, .018, 6);
    }
    k.both(s => {
      const belt: V[] = [[1.121 * s, 2.322, -.949], [.906 * s, 3.113, -.826], [.657 * s, 3.634, -.722],
        [.457 * s, 3.742, -.611], [.122 * s, 3.746, .236], [.521 * s, 3.707, .75],
        [.726 * s, 3.536, .819], [.963 * s, 3.151, .922], [1.169 * s, 2.338, .984]];
      k.path(navy, belt, .078);
      if (k.lod < 2) for (const end of [belt[0], belt[8]]) k.box('metal_bright', end, [.225, .129, .21]);
      if (!k.lod) k.path(gold, belt.map(at => add(at, [0, .075, 0])), .011, 4);
    });
    k.box('metal_bright', [0, 3.743, .237], [.364, .124, .25], .034);
    k.oval(berry, [0, 3.81, .237], [.093, .034, .093], n, 3);
  });
  gull(k, [.588, arch(.588) + .054, 2.72], b => feather(k, b, -1, .442, berry), { sleep: true });
}

export default {
  id: 'snooze', name: 'Five More Minutes', frames: ['pogo'],
  line: 'Fifteen hundred horsepower, and not one of them a morning horse.',
  paint: ['#8b1947', '#2781aa', '#ffbc3d'],
  horn: [
    ...Array.from({ length: 10 }, (_, i): Step => [i * .055, .176, i % 2 ? 1660 : 1225, 1178, .43, 'ring']),
    [.025, .058, 550, 112, .45, 'clack'], [.756, .138, 163, 69, .37, 'thump'],
    [.803, .523, 134, 51, .61, 'horn'], [.834, .598, 696, 117, .33, 'noise'], [1.448, .235, 640, 972, .14, 'whine'],
  ],
  draw(k) {
    quilt(k);
    bed(k);
    sleeper(k);
    socks(k);
    alarm(k);
    stuffing(k);
  },
} satisfies Body;
