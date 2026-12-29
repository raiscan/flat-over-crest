/** A caravan that has come away with the car's bumper still on the ball. */
import type { Body, BodyKit, V, Pair } from '../body.ts';
import { gull } from '../gull.ts';
import { face } from '../body.ts';

const cream = 'primary', cocoa = 'secondary', orange = 'accent', bright = 'metal_bright', iron = 'metal_dark', seal = 'trim';
const linen = '#fff6d6', ink = '#492116';

function skirts(k: BodyKit) {
  k.both(s => {
    const count = k.pick(47, 29, 17), lip: V[] = [], strip: V[][] = [];
    for (let i = 0; i <= count; i++) {
      const z = i / count * 4.861 - 2.235, step = 3.9 / count;
      const low = Math.max(...[-step, 0, step].map(d => k.arch(z + d, 1.541))) + .041 + Math.max(0, z - 2.182) * .84;
      const y = 2.149 + z * .061, x = 1.081 * s;
      strip.push([[x - .066, low, z], [x + .066, low, z], [x + .066, y, z], [x - .066, y, z]]);
      lip.push([s * 1.15, low + .009, z]);
    }
    k.dark(.89, () => k.rail(cream, strip));
    if (k.lod !== 2) {
      k.path(bright, lip, .023, 5);
      k.box(cocoa, [s * 1.146, 1.919, .122], [.013, .251, 1.337], .005);
      for (let i = 0; i < k.pick(12, 6, 0); i++) k.box(iron, [s * 1.158, 1.919, -.481 + i * 1.21 / k.pick(11, 5, 1)], [.031, .19, .055]);
      if (!k.lod) for (let j = 0; j < 9; j++) k.box(seal, [s * 1.233, 1.686, -.562 + j * .145], [.112, .012, .068]);
    }
  });
}

// Frames are proud of the skin. The glass and the curtains sit behind the rubber.
function pane(k: BodyKit, p: V, yaw: number, width: number, blind = false) {
  const [x, y, z] = p, near = !k.lod, w = width / 2;
  k.rotate(p, [0, yaw, 0], () => {
    k.box(seal, p, [width + .076, .577, .066], near ? .03 : 0);
    k.box('visor', [x, y, z + .035], [width, .499, .018]);
    k.box('glass', [x, y, z + .064], [width, .481, .006]);
    if (width > 1.2) k.box(bright, [x + width * .144, y, z + .057], [.028, .506, .041]);
    if (k.lod === 2) return;
    for (const t of [-1, 1]) {
      if (!blind) {
        const a = x + t * (w - .08);
        for (let j = 0; j < (near ? 5 : 2); j++) {
          const u = .13 * (j / (near ? 4 : 1) - .5);
          k.dark(j % 2 ? .46 : .89, () => k.box(linen, [a + u, y, z + .049], [near ? .029 : .088, .47, .015]));
        }
      }
      k.box(iron, [x + (w + .014) * t, y, z + .051], [.023, .518, .044]);
      k.box(t < 0 ? bright : iron, [x, y + .257 * t, z + .054], [width + .044, .027, .054]);
    }
    if (near) k.box(cream, [x, y - .298, z + .027], [width + .135, .027, .121]);
  });
}

// A little more of the orange coachline catches over each axle. Leave a space for the door to open.
function stripe(k: BodyKit, s: number, start: number, end: number, words: string) {
  const l = end - start;
  k.sign(face(s), [s * 1.147, 2.431, (start + end) / 2], [l, .539], cream, pen => {
    pen.box(cocoa, 0, 34, 100, 61);
    pen.box(ink, 0, 39, 100, 51);
    pen.box(orange, 0, 21, 100, 9);
    for (const root of [-1.686, 1.016]) {
      if (root < start || root >= end) continue;
      const point = (a: number, b: number): Pair => [100 * (.5 - s * ((root + a - start) / l - .5)), b];
      pen.fill(orange, point(0, 29), point(.105, 12), point(.21, 5), point(.52, 0), point(.34, 7), point(.321, 12),
        point(.44, 14), point(.721, 5), point(.849, 5), point(1.12, 11), point(.86, 9), point(.704, 12),
        point(.639, 18), point(.742, 20), point(.94, 15), point(1.087, 16), point(1.23, 24));
      pen.fill('#ffc457', point(.02, 28), point(.14, 14), point(.26, 9), point(.19, 19),
        point(.27, 22), point(.586, 13), point(.501, 24), point(.826, 23), point(.681, 28));
    }
    const pad = 100 * .055 / l;
    pen.text(linen, words, pad, 48, 100 - 2 * pad, 33, .123, 1.97);
  });
}

function side(k: BodyKit, s: number) {
  const near = !k.lod, far = k.lod === 2;
  const bay = (a: number, b: number, w: number, hole: number, door: boolean) => {
    const z = (a + b) * .5, l = b - a, x = s * 1.097;
    k.box(cream, [x, 2.746, z], [.065, 1.299, l], near ? .018 : 0);
    const courses = k.pick(24, 10, 0);
    for (let j = 0; j < courses; j++) {
      const y = 2.14 + 1.209 * j / (courses - 1);
      if (y < 2.715) {
        if (y < 2.239) k.box(cream, [s * 1.129, y, z], [.016, .016, l - .018]);
        continue;
      }
      k.both(f => {
        const span = l / 2 + f * (z - hole) - w / 2;
        if (span > .01) k.box(cream, [s * 1.13, y, (f < 0 ? a : b) - f * span / 2], [.017, .017, span]);
      });
    }
    pane(k, [s * 1.139, 3.04, hole], s * Math.PI / 2, w, door);
    if (s < 0) stripe(k, s, a, b, door ? 'HOLDING' : a < 0 ? "NOW WHO'S" : 'UP THE TRAFFIC?');
    if (door) {
      k.box(iron, [s * 1.14, 2.707, b - .097], [.053, .089, .156], .019);
      k.box(bright, [s * 1.18, 2.719, b - .108], [.049, .036, .151], .012);
      if (!far) for (const y of [2.138, 3.157]) k.box(bright, [s * 1.146, y, a], [.054, .109, .061]);
    }
  };
  const front = -1.689, back = 2.6;
  bay(front, -.427, 1.047, -1.066, false);
  bay(.48, back, 1.766, 1.532, false);
  k.box(seal, [s * 1.056, 2.735, .025], [.051, 1.264, .954]);
  const jamb: V = [s * 1.099, 2.74, -.408];
  k.rotate(jamb, [0, s < 0 ? -.133 : 0, 0], () => bay(-.41, .458, .419, .026, true));
  if (!far) {
    k.box(cream, [s * 1.151, 3.387, .031], [.136, .046, 1.044], near ? .016 : 0);
    k.box('lamp_indicator', [s * 1.203, 3.388, .03], [.049, .032, .257]);
  }
  if (s > 0) stripe(k, s, front, back, 'SLEEPS FOUR. NOT TONIGHT.');
  k.box(iron, [s * 1.135, 2.112, .453], [.08, .034, 4.313]);
  if (!far) {
    for (let j = 0; j < (near ? 3 : 1); j++) k.dark(.57, () =>
      k.box(cream, [s * 1.149, 2.066 - j * .057, .453], [.019, .014, 4.304]));
    if (near) for (let j = 0; j < 3; j++) k.dark(.6, () => k.box(cream, [s * 1.148, 1.9 - j * .057, 1.632], [.019, .014, 1.915]));
  }
}

function screen(k: BodyKit) {
  const pin: V = [0, 3.042, -1.993];
  k.rotate(pin, [.625, 0, 0], () => {
    k.box('glass', pin, [2.096, .881, .021]);
    for (const y of [2.612, 3.472]) k.box(seal, [0, y, -1.995], [2.193, .063, .067]);
    k.both(s => {
      // The pleats hang inside the raked glass. Suction draws just the free hems in.
      const top: V = [s * .917, 3.428, -1.918];
      k.spring('net' + s, top, { axis: [0, 0, -s], low: 0, limit: .486, horn: .64, hz: 5.1, damping: .39 }, () => {
        const n = k.pick(12, 6, 3);
        for (let j = 0; j < n; j++) {
          const f = (j + .5) / n, a = j % 2, z = -1.914 + .024 * a;
          const edge = (y: number, w: number): V[] => {
            const x = s * (1.006 - f * w), h = .536 * w / n;
            return [[x - h, y, z], [x + h, y, z], [x + h, y, z - .021], [x - h, y, z - .021]];
          };
          const bottom = 2.706 + .026 * Math.cos(j * 2.32);
          k.dark(a ? .65 : .99, () => k.rail(linen, [edge(bottom, .28), edge(2.921, .176), edge(3.434, .364)]));
          if (!k.lod) k.oval(linen, [s * (1.006 - f * .28), bottom, z - .01], [.021, .032, .012], 5, 2);
        }
        if (k.lod !== 2) k.box(cocoa, [s * .917, 2.919, -1.916], [.221, .051, .062], .011);
      });
      k.box(cream, [s * 1.065, 3.042, -1.993], [.112, .939, .1], .032);
      k.box(seal, [s * 1.008, 3.042, -2.007], [.042, .889, .043]);
      if (k.lod !== 2) {
        k.box(bright, [s * .667, 3.042, -2.021], [.024, .855, .028]);
        k.box(bright, [s * 1.06, 3.042, -2.047], [.023, .912, .024]);
      }
    });
  });
}

function roof(k: BodyKit) {
  const pin: V = [.253, 3.548, -.934];
  k.box(iron, pin, [.212, .064, .172], .02);
  k.spring('aerial', pin, { wind: .098, flutter: .051, force: [.08, .049, .273], hz: 3.5, limit: .211 }, () => {
    k.tube(bright, pin, [.253, 3.902, -.934], .039, .022);
    k.box(iron, [.253, 3.891, -.934], [.036, .043, 1.371]);
    const n = k.pick(8, 6, 4);
    for (let j = 0; j < n; j++) {
      const f = j / (n - 1), z = -1.559 + f * 1.23;
      k.box(bright, [.253, 3.891, z], [.631 + f * .742, .033, .036]);
      if (!k.lod) k.both(s => k.box(seal, [.253 + s * (.311 + f * .373), 3.891, z], [.032, .041, .048]));
    }
  });
  k.box(seal, [-.165, 3.566, .468], [1.109, .077, .768], .025);
  k.rotate([-.165, 3.59, .097], [-.137, 0, 0], () => {
    k.box(bright, [-.165, 3.593, .471], [1.162, .058, .822], .022);
    k.box('visor', [-.165, 3.621, .471], [1.042, .029, .714], .012);
    if (k.lod !== 2) {
      k.box('glass', [-.165, 3.641, .471], [1.046, .014, .717], .006);
      for (let i = -2; i <= 2; i++) k.box(iron, [-.165 + i * .193, 3.648, .471], [.025, .01, .71]);
    }
  });
  if (!k.lod) k.both(s => {
    const x = -.165 + s * .492;
    k.tube(bright, [x, 3.58, .653], [x, 3.684, .821], .018);
    for (let j = 0; j < 3; j++) {
      const x = s * (.761 + .096 * j);
      k.box(cream, [x, 3.564, .481], [.042, .035, 3.727]);
    }
  });
  gull(k, [-.157, 3.662, .213], b => {
    const [x, y, z] = b;
    for (const i of [-1, 0, 1]) {
      k.rail(i ? '#efb069' : '#759437', [-.011, .011].map(d => {
        const h = y + i * .021 + d;
        return [[x - .107, h, z - .093], [x, h, z + .024], [x + .08, h, z - .098]];
      }));
    }
  }, { scale: .899 });
}

// The two cushions are cut from the same roll of tartan.
function tea(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, red = '#b63425', blue = '#376761', gold = '#efb069';
  k.reveal('wall', () => {
    k.box('wood', [.136, 2.75, 1.565], [.069, 1.288, 2.054]);
    k.box('wood', [.613, 2.238, 1.559], [.911, .218, 2.09]);
    k.box('wood', [.458, 2.764, .574], [.672, 1.286, .057]);
    if (!far) {
      k.box(linen, [.173, 2.886, 1.574], [.034, .722, 1.887]);
      for (let i = 0; i < 3; i++) {
        const z = .94 + .631 * i;
        k.box('wood', [.339, 3.228, z], [.356, .291, .651], near ? .018 : 0);
        k.box(gold, [.521, 3.226, z], [.026, .231, .579]);
        k.box(iron, [.548, 3.164, z], [.027, .027, .113]);
      }
    }
    k.both(s => {
      const z = 1.568 + s * .729, a = z + s * .142;
      k.box(red, [.609, 2.435, z], [.872, .206, .525], near ? .039 : 0);
      k.box(red, [.608, 2.71, a], [.878, .578, .212], near ? .048 : 0);
      if (far) return;
      for (const [h, w, y, c] of [[.166, .462, 2.432, z], [.486, .161, 2.716, a]]) {
        k.sign('right', [1.052, y, c], [w, h], red, pen => {
          for (let j = 0; j < 2; j++) {
            const u = 13 + 53 * j;
            pen.box(blue, u, 0, 19, 100); pen.box(blue, 0, u, 100, 19);
            pen.box(gold, u + 7, 0, 4, 100); pen.box(gold, 0, u + 7, 100, 4);
          }
        });
      }
      if (near) for (let j = 0; j < 5; j++) {
        const x = .278 + j * .163;
        k.box(blue, [x, 2.729, a - .105 * s], [.066, .446, .017]);
        k.box(blue, [x, 2.539, z - .081 * s], [.066, .018, .303]);
        k.box(gold, [x, 2.736, a - .119 * s], [.013, .453, .009]);
      }
    });
    k.tube(iron, [.603, 2.323, 1.565], [.603, 2.696, 1.565], .066, .046, 7);
    k.box('wood', [.646, 2.67, 1.565], [.94, .077, .917], near ? .031 : 0);
    k.box(linen, [.646, 2.716, 1.565], [.956, .045, .914], near ? .018 : 0);
    const n = k.pick(16, 9, 5);
    k.both(s => {
      const z = 1.568 + .274 * s, x = .83 - .048 * s;
      k.tube(linen, [x, 2.738, z], [x, 2.755, z], .125, .152, n);
      k.tube(linen, [x, 2.754, z], [x, 2.891, z], .067, .094, n);
      if (far) return;
      k.tube(ink, [x, 2.89, z], [x, 2.893, z], .08, .08, n);
      k.tube(blue, [x, 2.846, z], [x, 2.862, z], .087, .091, n);
      k.hoop(linen, 'z', [x + .1, 2.819, z], .053, .014, near ? 11 : 6);
      if (near) {
        k.hoop(bright, 'y', [x, 2.756, z], .132, .004, 17);
        k.tube(bright, [x - .137, 2.767, z + .022], [x - .074, 2.767, z + .193], .009);
        k.oval(bright, [x - .142, 2.767, z + .025], [.02, .007, .032], 7);
      }
    });
    // One slice of sponge later and it will need the next spring up.
    const dish = (m: string, y: number, h: number, r: number) =>
      k.tube(m, [.476, y, 1.563], [.476, y + h, 1.563], r, r, n);
    dish(blue, 2.736, .023, .229); dish(gold, 2.758, .187, .19); dish(red, 2.834, .026, .197); dish(linen, 2.942, .027, .193);
    if (near) for (let i = 0; i < 7; i++) {
      const t = 2 * Math.PI * i / 7;
      k.oval(red, [.476 + .126 * Math.sin(t), 2.977, 1.563 + .126 * Math.cos(t)], [.028, .028, .028], 7);
    }
  });
}

function flex(k: BodyKit) {
  const lead = '#ff5207', root: V = [-.483, 2.273, 2.722];
  k.box(iron, [-.483, 2.296, 2.63], [.198, .147, .149], .018);
  k.tube(seal, [-.483, 2.285, 2.634], root, .085, .072);
  k.cable('lead', [root, [-.478, 2.255, 2.83], [-.306, 1.923, 2.951], [-.199, 1.575, 2.902],
      [-.22, .924, 2.901], [-.148, .371, 3.04], [-.046, .13, 3.161], [.038, .099, 3.225]], .033, lead, ([x, y, z]) => {
    k.tube(seal, [x, y, z], [x, y, z + .135], .054, .092, 8);
    k.tube(lead, [x, y, z + .111], [x, y, z + .166], .093, .094, 8);
    if (k.lod !== 2) for (const a of [0, 2.1, 4.2]) {
      const p = x + .046 * Math.sin(a), q = y + .046 * Math.cos(a);
      k.tube(bright, [p, q, z + .161], [p, q, z + .207], .012, .012, 5);
    }
  });
}

function rear(k: BodyKit) {
  const near = !k.lod;
  pane(k, [0, 3.034, 2.69], 0, 1.801);
  k.box(iron, [0, 1.886, 2.622], [2.094, .148, .111], .021);
  k.box(cream, [0, 1.995, 2.607], [2.212, .235, .102], .024);
  if (k.lod !== 2) k.both(s => {
    const x = s * .894;
    k.box(seal, [x, 1.931, 2.668], [.271, .122, .059], .012);
    k.box('#c33723', [x, 1.932, 2.702], [.223, .081, .023], .008);
    if (near) {
      k.path(bright, [[x, 1.956, 2.555], [s * .689, 1.806, 2.481], [s * .474, 1.787, 2.222]], .026);
      k.bolt([x, 1.873, 2.674], [0, 0, 1], .023);
    }
  });
  k.box(cocoa, [0, 2.36, 2.694], [2.148, .312, .023]);
  k.box(orange, [0, 2.593, 2.694], [2.148, .091, .023]);
  k.box(bright, [0, 2.14, 2.721], [2.229, .092, .139], .034);
  k.box(seal, [0, 2.356, 2.713], [.982, .282, .065], .021);
  k.plate('back', [0, 2.356, 2.757], 'NO TOW', .917);
  k.both(s => {
    const x = s * .932;
    k.box(iron, [x, 2.391, 2.734], [.256, .455, .097], .026);
    for (const [j, m] of ['lamp_reverse', 'lamp_tail', 'lamp_brake', 'lamp_indicator'].entries()) {
      k.box(m, [x, 2.238 + j * .1, 2.786], [.215, .088, .047]);
    }
    if (!near) return;
    const hook: V[] = [[x, 2.676, 2.683], [x, 2.676, 2.763], [.721 * s, 2.676, 2.763], [.721 * s, 2.676, 2.683]];
    k.path(cream, hook, .028, 6);
    for (let j = 0; j < 5; j++) k.box(bright, [s * .635, 2.281 + .042 * j, 2.72], [.217, .018, .053]);
    k.box('lamp_indicator', [x, 3.403, 2.675], [.173, .059, .042], .015);
  });
  if (near) for (let i = 0; i < 6; i++) k.box(cream, [0, 2.15 + .107 * i, 2.684], [2.14, .017, .018]);
}

// The frame brings the clocks. The caravan brings the walnut veneer.
function dash(k: BodyKit) {
  const near = !k.lod;
  k.box('interior', [0, 2.326, -1.481], [2.153, .354, 1.384], .055);
  if (k.lod === 2) return;
  k.box('wood', [0, 2.475, -.817], [1.952, .22, .144], .028);
  if (near) k.both(s => {
    k.box(seal, [s * .678, 2.505, -.743], [.269, .108, .023], .01);
    for (let i = -2; i <= 2; i++) k.box(iron, [s * .678, 2.505 + .019 * i, -.727], [.245, .009, .01]);
  });
}

function shell(k: BodyKit) {
  k.box(iron, [0, 2.107, .215], [2.214, .094, 4.86], .04);
  k.box(cream, [0, 2.387, -2.193], [2.239, .63, .139], .046);
  dash(k);
  k.loft(cream, [
    [-1.755, 3.376, 3.438, 1.084, .029], [-1.628, 3.366, 3.523, 1.128, .072],
    [-1.34, 3.356, 3.565, 1.139, .083], [2.367, 3.356, 3.565, 1.139, .08],
    [2.61, 3.355, 3.51, 1.121, .062], [2.693, 3.347, 3.403, 1.064, .025],
  ]);
  k.box(cream, [0, 2.747, 2.625], [2.232, 1.316, .119], .044);
  k.both(s => {
    const x = s * 1.096;
    k.box(cream, [x, 2.393, -1.952], [.066, .657, .555]);
    k.panel('glass', 'x', x, .021, [[-2.261, 2.662], [-1.681, 3.416], [-1.629, 3.416], [-1.629, 2.662]]);
    if (k.lod !== 2) k.path(seal, [[x, 3.364, -1.679], [x, 2.716, -1.679], [x, 2.716, -2.211], [x, 3.364, -1.679]], .027, 5);
    k.box(cocoa, [s * 1.13, 2.356, -1.943], [.029, .317, .541]);
    k.box(orange, [s * 1.132, 2.564, -1.943], [.025, .051, .54]);
    k.number(face(s), [s * 1.151, 2.357, -1.948], .41);
    k.box(bright, [s * 1.145, 1.645, .052], [.329, .077, 1.483], .027);
    k.path(bright, [[s * 1.126, 2.691, -2.251], [s * 1.134, 3.391, -1.714], [s * 1.145, 3.45, -1.635],
      [s * 1.145, 3.453, 2.426], [s * 1.119, 3.385, 2.637], [s * 1.115, 2.12, 2.666]], .021, k.pick(7, 5, 4));
    if (s > 0) k.spring('wall', [x, 2.735, .475], { lose: 9, toss: [4.12, 2.4, 1.94], float: true,
      off: [[0, .16, 217, 77, .31, 'thump'], [.091, .25, 2061, 1944, .29, 'ring']] }, () => side(k, s));
    else side(k, s);
  });
  tea(k);
  rear(k);
  screen(k);
  roof(k);
}

// Two pulleys, a toothed belt and the three mouths of the blower fill the gas locker.
function blower(k: BodyKit) {
  const n = k.pick(22, 11, 7), near = !k.lod, far = k.lod === 2;
  k.box(iron, [0, 2.137, -2.698], [1.137, .548, .542], .071);
  k.box(bright, [0, 2.443, -2.664], [.935, .197, .647], .054);
  k.loft(bright, [[-3.042, 2.47, 2.684, .501, .096], [-2.8, 2.472, 2.68, .484, .103], [-2.31, 2.426, 2.661, .361, .082]]);
  for (let i = -1; i <= 1; i++) {
    const x = i * .306;
    k.tube(seal, [x, 2.58, -3.041], [x, 2.58, -3.077], .09, .094, n);
    if (near) k.hoop(bright, 'z', [x, 2.58, -3.079], .099, .014, 16);
    k.box(orange, [x, 2.579, -3.084], [.176, .031, .01]);
  }
  k.box(seal, [0, 2.224, -3.001], [.284, .296, .097]);
  for (const y of [2.059, 2.364]) {
    k.tube(seal, [0, y, -2.955], [0, y, -3.049], .148, .148, n);
    k.tube(bright, [0, y, -3.046], [0, y, -3.073], .135, .126, n);
    if (far) continue;
    k.tube(iron, [0, y, -3.069], [0, y, -3.082], .097, .102, n);
    k.tube(bright, [0, y, -3.078], [0, y, -3.112], .059, .044, 6);
    if (near) k.studs([0, y, -3.082], .077, 5, .012);
  }
  k.both(s => {
    const p: V = [.418 * s, 2.29, -2.785];
    k.rotate(p, [0, 0, .301 * s], () => {
      k.box(orange, p, [.434, .283, .504], near ? .069 : 0);
      const m = k.pick(6, 4, 0);
      for (let j = 0; j < m; j++) k.box(bright, [.418 * s, 2.199 + j * .189 / (m - 1), -3.047], [.34, .018, .029]);
    });
    if (far) return;
    k.path(iron, [[.236 * s, 2.062, -3.027], [.443 * s, 2.026, -3.041], [.641 * s, 2.198, -2.815],
      [.654 * s, 2.412, -2.585], [.328 * s, 2.479, -2.378]], .031, near ? 7 : 4);
    if (near) {
      for (let j = 0; j < 6; j++) k.box(iron, [.485 * s, 2.58, -2.993 + j * .05], [.028, .094, .024]);
      k.pipe([[.229 * s, 2.057, -2.989], [.229 * s, 1.903, -2.959], [.549 * s, 1.88, -2.881]], .019);
    }
  });
}

function hitch(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2, pin: V = [0, 1.763, -3.291];
  k.both(s => k.tube(iron, [s * .766, 1.958, -2.024], [0, 1.834, -3.23], .06));
  k.tube(bright, [0, 1.754, -3.246], [0, 1.919, -3.209], .079);
  k.box(iron, [0, 1.873, -3.152], [.206, .121, .335], .046);
  k.box(iron, [0, 1.732, -3.214], [.38, .129, .162], .022);
  if (near) {
    k.tube(bright, [0, 1.899, -3.219], [0, 1.961, -3.219], .105, .082, 12);
    k.both(s => k.bolt([s * .069, 1.934, -3.107], [0, 1, 0], .015));
  }
  if (!far) {
    k.path(bright, [[0, 1.916, -3.091], [0, 2.015, -3.178], [0, 2.028, -3.317]], .033);
    k.box(seal, [0, 2.023, -3.306], [.105, .068, .167], .023);
    k.path(iron, [[-.176, 1.845, -2.945], [-.192, 1.671, -3.009], [-.122, 1.537, -3.165], [.072, 1.593, -3.253], [.088, 1.753, -3.264]], .017);
  }
  // One rubber end cap. The other end is still on the car.
  k.rotate(pin, [0, .016, -.16], () => {
    k.box(bright, [.257, 1.733, -3.305], [1.607, .211, .154], .056);
    k.box(seal, [.267, 1.72, -3.378], [1.512, .072, .041], .017);
    k.box(seal, [1.038, 1.722, -3.211], [.109, .195, .283], .039);
    k.box('#c33723', [.838, 1.729, -3.401], [.219, .089, .021], .007);
    if (near) {
      k.panel(bright, 'z', -3.333, .077, [[-.501, 1.833], [-.655, 1.863], [-.581, 1.747], [-.704, 1.669], [-.512, 1.622]]);
      k.box(iron, [-.573, 1.721, -3.305], [.132, .047, .039]);
      for (const x of [-.391, .34, .673]) k.bolt([x, 1.72, -3.398], [0, 0, -1], .018);
    }
  });
}

function locker(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.box(seal, [0, 2.269, -2.338], [1.913, .619, .481], .042);
  blower(k); hitch(k);
  k.both(s => {
    const x = s * .926;
    k.box(orange, [x, 2.26, -2.434], [.427, .565, .418], .065);
    const lid: V = [s * .77, 2.623, -2.478];
    k.rotate(lid, [.3, 0, s * .73], () => {
      k.box(cream, [s * .887, 2.623, -2.478], [.663, .073, .549], .027);
      if (far) return;
      k.box(cocoa, [s * .887, 2.66, -2.484], [.597, .017, .125]);
      k.box(orange, [s * .887, 2.66, -2.588], [.597, .014, .04]);
      k.box(iron, [s * 1.147, 2.581, -2.441], [.072, .049, .087], .014);
      if (near) for (const z of [-2.63, -2.327]) k.box(bright, [s * .61, 2.661, z], [.1, .033, .071], .008);
    });
    const n = k.pick(18, 11, 7);
    k.tube(seal, [x, 2.312, -2.613], [x, 2.312, -2.68], .184, .18, n);
    if (!far) {
      k.tube(bright, [x, 2.312, -2.663], [x, 2.312, -2.721], .172, .147, n);
      k.box('lamp_indicator', [x, 2.089, -2.641], [.242, .066, .027], .008);
    }
    k.tube('lamp_head', [x, 2.312, -2.672], [x, 2.312, -2.737], .13, .118, n);
    for (let j = 0; j < (far ? 2 : 4); j++) {
      const z = -2.856 + (far ? .396 : .151) * j;
      k.pipe([[s * .398, 2.199, z], [s * .668, 2.148, z], [s * .828, 1.922, z - .041],
        [s * 1.23, 1.951, z - .076], [s * 1.372, 2.064, z - .112]], far ? .092 : .067);
      if (near) k.tube(iron, [s * 1.134, 1.944, z - .069], [s * 1.177, 1.948, z - .072], .071);
    }
  });
}

export default {
  id: 'unhitched', name: 'Unhitched', frames: ['stilts'],
  line: 'Forty years at the front of the queue. Now it knows why everybody was in such a hurry.',
  paint: ['#ffe9b5', '#642b19', '#f45c15'],
  horn: [[0, .196, 248, 77, .64, 'horn'], [0, .135, 462, 102, .35, 'noise'], [.15, .226, 271, 1267, .22, 'whine'],
    [.326, .087, 1843, 214, .55, 'clack'], [.334, .251, 512, 96, .32, 'ring'],
    [.572, .183, 2118, 1997, .38, 'ring'], [.624, .151, 2530, 2431, .34, 'ring'], [.683, .245, 1773, 1674, .26, 'ring']],
  draw(k) {
    k.box(iron, [0, k.floor + .048, .11], [1.572, .096, 2.114], .026);
    skirts(k);
    k.rotate([0, k.floor, 0], [-.061, 0, 0], () => shell(k));
    locker(k); flex(k);
  },
} satisfies Body;
