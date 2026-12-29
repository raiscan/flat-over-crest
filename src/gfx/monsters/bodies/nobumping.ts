/** One dodgem. The rubber gives first, then the tub tips on its mounting. */
import { type Body, type BodyKit, type V, type Sign, type Pair, face } from '../body.ts';
import { gull } from '../gull.ts';
import { type Section, tau } from '../kit.ts';

const chrome = 'metal_bright', nickel = 'metal_dark', rubber = 'rubber', black = 'trim';
const cherry = 'primary', cream = 'secondary', ice = 'accent', gold = '#f7ad23', bulb = '#fff8dc';

// Straight sides, round nose, tighter turn at the tail. Pull the rubber down under the headlamp.
const halfWidth = 1.625;
const dip = (t: number) => .348 * Math.max(0, 1 - 3.1 * t * t) ** 2;
function round(k: BodyKit, section: Pair[]) {
  const n = k.pick(12, 7, 4), rows: V[][] = [];
  for (let i = 0; i < 4; i++) {
    const front = i > 1, x = front ? .315 : .677, z = front ? -1.437 : 1.781;
    for (let j = 0; j <= n; j++) {
      const a = tau * .25 * (i + j / n), c = Math.cos(a), s = Math.sin(a);
      const r = halfWidth - x, drop = front ? dip(c) : 0;
      rows.push(section.map(([inset, y]): V =>
        [(i === 1 || i === 2 ? -x : x) + (r - inset) * c, y - drop, z + (r + (front ? .163 : .085) - inset) * s]));
    }
  }
  return [...rows, rows[0]];
}

function lamps(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.both(s => {
    const x = s * .912, p: V = [x, 2.221, 2.781];
    k.rotate(p, [0, s * .25, 0], () => {
      k.box(chrome, p, [.427, .267, .119], near ? .039 : 0);
      k.box(black, [x, 2.221, 2.831], [.382, .229, .064], near ? .02 : 0);
      k.box('lamp_tail', [x, 2.173, 2.868], [.216, .078, .036], near ? .011 : 0);
      k.box('lamp_brake', [x, 2.268, 2.868], [.216, .082, .036], near ? .011 : 0);
      if (far) return;
      k.box('lamp_indicator', [x + .144 * s, 2.217, 2.865], [.056, .176, .036], near ? .009 : 0);
      k.box('lamp_reverse', [x - .144 * s, 2.217, 2.865], [.056, .176, .036], near ? .009 : 0);
      if (near) for (let j = -3; j <= 3; j++)
        k.box('lamp_brake', [x + j * .027, 2.268, 2.888], [.007, .071, .008]);
    });
  });
  // One string of warm bulbs follows the dip in the rubber beneath the star.
  function stud(i: number, x: number, a: number) {
    const c = Math.cos(a), s = Math.sin(a), y = 2.205 - dip(s);
    const p = (r: number): V => [x + (halfWidth - .315 + r) * s, y, -1.437 - (1.473 + r) * c];
    if (near) k.tube(chrome, p(-.044), p(.024), .068, .064, 8);
    k.tube(i % 2 ? 'bulb_ffb224' : 'bulb_fff3bb', p(near ? .022 : -.036), p(.062), .054, .04, k.pick(8, 5, 4));
  }
  for (let j = -1; j <= 1; j++) stud(j, .159 * j, 0);
  k.both(s => {
    for (let j = 0; j < 10; j++) stud(j, .315 * s, s * j * tau / 48);
  });
}

// A change machine serves as the grille. Each tube has paid out a different number of tokens.
function changer(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  k.box(nickel, [0, 1.548, -2.868], [.912, .438, .18], far ? 0 : .072);
  k.box(chrome, [0, 1.504, -2.944], [.863, .366, .094], near ? .034 : 0);
  k.box(black, [0, 1.517, -2.988], [.766, .282, .054], near ? .017 : 0);
  for (let i = -2; i <= 2; i++) {
    const x = i * .148, n = 3 + (i + 4) * 5 % 4;
    if (near) {
      for (let j = 0; j < n; j++) {
        const y = 1.378 + j * .042;
        k.tube(j % 2 ? gold : '#f8c959', [x, y, -2.973], [x, y + .037, -2.973], .063, .063, 8);
      }
      k.box('mirror', [x, 1.653, -3.02], [.107, .014, .055]);
    } else k.box(gold, [x, 1.381 + .021 * n, -3.022], [.083, .042 * n, .018]);
  }
  if (!far) for (let i = -2.5; i <= 2.5; i++)
    k.tube(chrome, [i * .148, 1.362, -3.034], [i * .148, 1.672, -3.034], .025, .022, near ? 9 : 5);
}

// A smaller striking of the same star as the headlamp.
function token(k: BodyKit, [x, y, z]: V, r: number) {
  const p = (d: number): V => [x, y, z + r * d], n = k.pick(r < .1 ? 14 : 18, 9, 7);
  k.tube(gold, p(-.144), p(.066), r, r, n);
  if (k.lod === 2) return;
  k.tube('#f8c959', p(.066), p(.134), r, r * .882, n);
  k.tube('#b65618', p(.132), p(.162), r * .797, r * .797, n);
  if (!k.lod && r > .18) k.hoop(gold, 'z', p(.134), r * .851, r * .041, 18);
  k.both(s => k.both(t => {
    k.tube('#f8c959', p(.177), [x + s * r * .496, y + t * r * .496, z + r * .177], r * .306, .003, 4);
  }));
}

// A half turn pays for the ride. Hold the drum halfway round until the little leap is over.
function slot(k: BodyKit) {
  const pin: V = [.344, 2.635, -1.103];
  k.spring('slot', pin, {
    parent: 'tub', low: 0, limit: Math.PI, hz: 6.74, damping: .92,
    move: m => m.horn ? tau / 4 : m.toots % 2 * Math.PI,
  }, () => {
    for (const a of [0, Math.PI]) k.rotate(pin, [a, 0, 0], () => token(k, [.344, 2.817, -1.103], .084));
  });
}

function escutcheon(k: BodyKit) {
  const pin: V = [.344, 2.766, -1.103], near = !k.lod;
  k.rotate(pin, [-.061, 0, 0], () => {
    k.box(chrome, pin, [.289, .043, .351], near ? .016 : 0);
    k.box(black, [.344, 2.789, -1.103], [.193, .009, .237]);
    if (near) k.both(s => {
      k.box(nickel, [.344 + .104 * s, 2.796, -1.103], [.017, .026, .247], .006);
      k.both(t => k.bolt([.344 + .116 * s, 2.789, -1.103 + t * .145], [0, 1, 0], .009));
    });
  });
}

function tokens(k: BodyKit) {
  const near = !k.lod, n = k.pick(22, 12, 7);
  const edge = '#f8c959';
  for (let i = -2; i <= 2; i++) {
    const x = i * .246, z = 3.182 + .016 * Math.cos(i * 11), count = 4 + (i + 3) * 3 % 5;
    if (near) for (let j = 0; j < count; j++) {
      const y = 1.388 + .034 * j, u = x + .013 * Math.sin(7 * i + 4 * j);
      k.tube(j % 2 ? gold : edge, [u, y, z], [u, y + .031, z], .113, .113, 8);
    } else k.tube(gold, [x, 1.388, z], [x, 1.388 + .034 * count, z], .118, .118, n);
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * .42, r = i ? .169 : .228, y = 1.507 + r;
    const pin: V = [x, y, 3.261];
    k.rotate(pin, [-.239 + i * .084, -.154 * i, .318 * i], () => token(k, pin, r));
  }
}

function skirt(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  const pin: V = [0, 1.641, 3.044];
  k.spring('skirt', pin, {
    parent: 'ring', limit: .001, lose: 9, toss: [1.612, 1.07, 3.746],
    off: [[0, .084, 565, 165, .442, 'clack'], [.025, .222, 1958, 1881, .32, 'ring'],
      [.082, .237, 2084, 2015, .31, 'ring'], [.119, .266, 1596, 1522, .23, 'ring']],
  }, () => {
    k.box(rubber, pin, [1.455, .849, .138], near ? .051 : 0);
    k.box(nickel, [0, 1.98, 2.944], [1.453, .116, .362], near ? .034 : 0);
    if (far) return;
    for (let j = -7; j <= 7; j++) {
      const x = j * .087, h = .269 - .002 * j * j;
      k.tube(black, [x, 1.617 - h, 3.111], [x, 1.617 + h, 3.111], .021, .021, near ? 6 : 4);
    }
    k.box(chrome, [0, 1.987, 3.128], [1.392, .084, .032], .011);
    k.tube(nickel, [-.692, 1.268, 3.096], [.692, 1.268, 3.096], .031, .031, 8);
    if (near) for (let i = -2; i <= 2; i++) k.bolt([i * .311, 1.987, 3.147], [0, 0, 1], .024);
  });
  k.reveal('skirt', () => {
    // A polished scoop full of change. Draw the lip, floor and sides separately so the coins can sit inside.
    k.box(chrome, [0, 1.669, 2.979], [1.454, .754, .182], near ? .066 : 0);
    k.box(black, [0, 1.672, 3.057], [1.307, .607, .071], near ? .026 : 0);
    k.box(chrome, [0, 1.348, 3.175], [1.432, .096, .343], near ? .028 : 0);
    k.box(nickel, [0, 1.421, 3.316], [1.398, .171, .062], near ? .023 : 0);
    k.tube('mirror', [-.697, 1.502, 3.327], [.697, 1.502, 3.327], .047, .047, k.pick(16, 9, 5));
    k.both(s => {
      if (far) k.box(chrome, [s * .681, 1.536, 3.178], [.052, .376, .251]);
      else k.panel(chrome, 'x', s * .681, .057, [[3.04, 1.326], [3.282, 1.326], [3.346, 1.426],
        [3.346, 1.53], [3.287, 1.618], [3.066, 1.834], [3.04, 1.834]]);
    });
    tokens(k);
  });
}

function bumper(k: BodyKit) {
  star(k);
  lamps(k);
  changer(k);
  k.box(nickel, [0, 1.923, 2.808], [1.319, .211, .292]);
  k.box(nickel, [0, 1.672, 2.911], [1.377, .684, .216], k.lod ? 0 : .049);
  k.rail(rubber, round(k, [[.041, 1.941], [.001, 2.062], [.001, 2.389], [.046, 2.481],
    [.15, 2.516], [.35, 2.491], [.416, 2.409], [.416, 1.985], [.316, 1.903], [.141, 1.901]]));
  k.both(s => {
    // The run between the two bends is straight even at the lowest detail.
    k.box(black, [s * 1.576, 2.208, .172], [.099, .57, 3.18], k.lod ? 0 : .014);
    k.name(face(s), [s * 1.628, 2.208, .172], [3.139, .537], 'nobumping', '#111322');
  });
  if (k.lod === 2) return;
  for (const [inset, y, r] of [[.102, 2.501, .022], [.021, 1.987, .014], [.02, 2.448, .015]]) {
    const path = round(k, [[inset, y]]).map(row => row[0]);
    if (y > 2.49) k.path(chrome, path, r, k.lod ? 4 : 6);
    else if (!k.lod) k.path(black, path, r, 4);
  }
}

// Flecks are in the paint sheet. The same patch goes on both wings and both decks.
function flake(pen: Sign) {
  let seed = 17317;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 375; i++) {
    const x = rnd() * 100, y = rnd() * 100, r = .127 + rnd() * .348;
    pen.box(i % 4 === 0 ? '#831436' : '#ffe5a3', x, y, r, r * 1.68);
  }
}

function enamel(k: BodyKit, shell: Section[]) {
  k.loft(cherry, shell, k.pick(4, 2, 1));
  if (k.lod === 2) return;
  k.drape(shell.map(([z, , h, w, r = 0]) =>
    [-1, 1].map((s): V => [s * (w - r - .014), h + .005, z])), [.984, .695], cherry, flake);
}

function wing(k: BodyKit, s: number, cuts: Section[]) {
  for (const cut of cuts) cut[5] = s * cut[5]!;
  const n = k.pick(5, 3, 1);
  k.loft(cherry, cuts, n);
  // The stripe follows the rolled edge of the moulding. Its width is the radius of the corner.
  const row = (angle: number, gap: number) => cuts.map(([z, lo, h, w, radius = 0, x = 0]): V => {
    const r = Math.min(w * .995, (h - lo) * .4975, radius);
    return [x + s * (w - r + (r + gap) * Math.cos(angle)), h - r + (r + gap) * Math.sin(angle), z];
  });
  if (k.lod === 2) {
    k.path(cream, row(.776, 0), .048, 4);
    return;
  }
  const rows: V[][] = [];
  for (let j = n; j >= 0; j--) {
    const strip = row(.25 * tau * j / n, .006);
    rows.push(s > 0 ? strip.reverse() : strip);
  }
  k.drape(rows, [.997, .193], cherry, pen => {
    flake(pen);
    const arc = (width: number): Pair[] => Array.from({ length: 43 }, (_, i) => {
      const u = (i - 21) / 21, t = Math.min(1, 2.63 * (1 - Math.abs(u)));
      return [50 + 45 * u, 53 + width * t * (2 - t)];
    });
    pen.fill('#491c2c', ...arc(-17), ...arc(32).reverse());
    pen.fill(cream, ...arc(-25), ...arc(26).reverse());
    pen.line(gold, 2.7, ...arc(39));
  });
  k.path('mirror', row(tau / 4, .012).slice(4, 14), .022, k.pick(8, 5, 4));
}

function star(k: BodyKit) {
  const y = 2.421, n = k.pick(28, 16, 8);
  const at = (z: number): V => [0, y, -z];
  k.tube(chrome, at(2.565), at(2.785), .197, .164, n);
  if (k.lod === 2) {
    k.panel('lamp_head', 'z', -2.788, .044, [[0, y + .216], [.124, y + .09], [.632, y], [.124, y - .09],
      [0, y - .216], [-.124, y - .09], [-.632, y], [-.124, y + .09]]);
  } else {
    // Cast points and shorter rays between them, set into the dipping nose of the rubber.
    const shape = (size: number): Pair[] => Array.from({ length: 16 }, (_, j) => {
      const a = j * tau / 16, r = size * (j % 2 ? .465 : j % 4 ? .791 : 1);
      return [Math.cos(a) * r * (j % 8 ? .34 : .656), y + .237 * r * Math.sin(a)];
    });
    k.panel('mirror', 'z', -2.796, .062, shape(1));
    k.panel('lamp_head', 'z', -2.836, .024, shape(.852));
    k.tube(gold, at(2.838), at(2.87), .129, .108, n);
  }
  k.tube('lamp_head', at(2.785), at(2.913), k.lod === 2 ? .169 : .103, .073, n);
  if (!k.lod) k.hoop(chrome, 'z', at(2.881), .096, .013, n);
}

function bench(k: BodyKit) {
  const near = !k.lod, far = k.lod === 2;
  const pin: V = [0, 2.891, .866];
  k.rotate(pin, [.188, 0, 0], () => {
    k.box(ice, pin, [2.367, .979, .382], .163);
    if (far) return;
    const piping: V[] = [];
    for (let j = 0; j <= 20; j++) {
      const x = .1131 * (j - 10);
      piping.push([x, 3.345 - .084 * (x / 1.14) ** 8, .715]);
    }
    k.path(bulb, [[-1.143, 2.546, .744], ...piping, [1.143, 2.546, .744]], .018, near ? 7 : 4);
    for (let i = -7; i <= 7; i++) {
      const x = i * .146, roll = .065 * (i / 7) ** 4;
      if (near) k.box(ice, [x, 2.908 - .5 * roll, .693], [.143, .836 - roll, .178], .058);
      else if (i !== 7) k.box('#3289a7', [x + .073, 2.924 - .5 * roll, .674], [.013, .731 - roll, .009]);
      if (near && i % 2) {
        k.tube('#3289a7', [x, 2.888, .619], [x, 2.888, .592], .026, .024, 9);
        k.tube(ice, [x, 2.888, .594], [x, 2.888, .586], .017, .017, 9);
      }
    }
  });
  k.both(s => {
    const x = s * .822;
    k.box(ice, [x, 2.507, .324], [.724, .244, .856], .084);
    k.box('interior', [x, 2.375, .382], [.709, .154, .66], .045);
    if (far) return;
    k.path(bulb, [[x - .336, 2.568, .433], [x - .337, 2.568, -.062], [x - .278, 2.568, -.101],
      [x + .273, 2.568, -.101], [x + .337, 2.568, -.062], [x + .336, 2.568, .433]], .014, near ? 6 : 4);
    for (let i = -2; i <= 2; i++) k.box(ice, [x + i * .132, 2.609, .262], [.129, .104, .651], near ? .042 : 0);
    k.box(rubber, [x, 2.345, -.443], [.698, .042, .688], .016);
    if (near) for (let i = -5; i <= 5; i++) k.box(black, [x + i * .059, 2.369, -.441], [.027, .013, .586]);
  });
}

function passenger(k: BodyKit) {
  const foot: V = [.795, 2.665, .176], f = 1.55;
  const p = (x: number, y: number, z: number): V => [foot[0] + x * f, foot[1] + y * f, foot[2] + z * f];
  gull(k, foot, ([x, y, z]) => {
    // A cherry from Wobbler. Only the stalk is in his beak.
    const fruit: V = [x + .065, y - .154, z - .028];
    k.oval('#bd1037', fruit, [.074, .072, .072], k.pick(12, 7, 5));
    k.path('#2f803d', [[x + .047, y + .045, z], [x, y, z], [x + .012, y - .043, z - .025], fruit], .009, 5);
    if (!k.lod) {
      k.oval(bulb, [x + .089, y - .12, z - .086], [.017, .013, .011], 6, 3);
      k.oval('#2f803d', [x + .087, y + .021, z], [.068, .013, .039], 7, 4);
    }
    // The quick-release buckle stays fastened even in mid-air.
    k.path('harness', [p(-.053, .133, .132), p(-.085, .109, .017), p(-.078, .094, -.066),
      p(-.045, .087, -.111), p(.036, .089, -.119), p(.082, .098, -.061), p(.077, .125, .077),
      p(.044, .129, .137), p(-.053, .133, .132)], .023, 5);
    k.box(chrome, p(.008, .089, -.131), [.069, .062, .025], .006);
    if (k.lod < 2) k.box(black, p(.008, .089, -.14), [.039, .029, .011]);
  }, { scale: f, parent: 'tub' });
}

function steering(k: BodyKit) {
  const wheel: V = [-.839, 2.939, -.458], near = !k.lod, far = k.lod === 2;
  const p = (x: number, y: number, z = 0): V => [wheel[0] + x, wheel[1] + y, wheel[2] + z];
  k.spring('wheel', wheel, { parent: 'tub', axis: [0, .597, .802], rear: 2.72, limit: 3.07, hz: 4.38, damping: .45 }, () => {
    k.rotate(wheel, [-.64, 0, 0], () => {
      k.tube(nickel, p(0, 0, -.51), wheel, .085, .047, 8);
      k.hoop(black, 'z', wheel, .251, .036, k.pick(32, 16, 9));
      for (let j = 0; j < 3; j++) {
        const a = j * tau / 3;
        k.tube(chrome, p(0, 0, -.024), p(.249 * Math.sin(a), -.249 * Math.cos(a)), .041, .022, k.pick(8, 5, 4));
      }
      k.tube(chrome, p(0, 0, -.037), p(0, 0, .039), .084, .074, k.pick(20, 9, 6));
      k.tube(gold, p(0, 0, .039), p(0, 0, .056), .059, .053, k.pick(20, 9, 6));
      if (far) return;
      if (near) k.hoop('mirror', 'z', wheel, .286, .009, 20);
      k.box(bulb, p(0, .251), [.053, .078, .075], .016);
    });
  });
}

function pole(k: BodyKit) {
  const foot: V = [.736, 2.759, 2.087], tip: V = [.793, 3.675, 2.952];
  const brush = (x: number, y: number, z: number): V => [tip[0] + x, tip[1] + y, tip[2] + z];
  const near = !k.lod, far = k.lod === 2, n = k.pick(16, 9, 6);
  k.spring('pole', foot, {
    axis: [0, 1, -.42], parent: 'tub', limit: .382, move: m => -.061 * m.side, force: [.122, -.053, .031],
    horn: -.228, delay: .211, duration: .403, hz: 2.29, damping: .28,
  }, () => {
    const curve: [V, V, V, V] = [foot, [.736, 3.604, 2.06], [.747, 3.528, 2.294], tip];
    k.curve(nickel, curve, .066, .034);
    k.tube(black, foot, [.736, 3.05, 2.103], .096, .071, n);
    k.tube(chrome, brush(0, -.014, -.122), brush(0, .091, .176), .055, .038, n);
    k.tube(gold, brush(0, .098, -.048), brush(0, .098, .239), .031, .038, n);
    if (far) return;
    k.curve(chrome, curve.map(([x, y, z], j) => [x + .062 - j * .01, y, z]) as [V, V, V, V], .014, .008);
    // The coil closes up round the spigot.
    const turns = 5, cuts = turns * (near ? 11 : 7), wire: V[] = [];
    for (let j = 0; j <= cuts; j++) {
      const t = j / cuts, a = turns * tau * t, r = .11 - .027 * t;
      wire.push([foot[0] + r * Math.cos(a), 2.846 + t * .275, foot[2] + r * Math.sin(a) + t * .019]);
    }
    k.path(chrome, wire, .019, near ? 5 : 4);
    k.tube(gold, [.74, 3.098, 2.108], [.74, 3.155, 2.115], .078, .071, n);
    k.both(s => k.tube(nickel, tip, brush(0, .1, .091 + s * .112), .026, .021, 6));
    if (near) for (let i = 0; i < 7; i++)
      k.tube('#e78848', brush(0, .117, i * .041 - .038), brush(0, .145, i * .041 - .016), .017, .011, 6);
  });
  // One blue arc lifts with the relay. No timer, flashing or strobe.
  k.spring('spark', tip, { parent: 'pole', limit: .001, hop: [.015, .034, .076], delay: .214, duration: .388 }, () => {
    const sky = '#29baff';
    k.path(sky, [brush(-.033, .154, -.029), brush(-.089, .198, .019), brush(.009, .146, .093),
      brush(.086, .185, .182), brush(.127, .171, .277)], .012, 4, .008);
    if (!far) {
      k.path(sky, [brush(-.004, .14, .08), brush(.073, .194, .033), brush(.164, .168, -.008)], .019, 4, .004);
      k.oval('#b6fcff', brush(.007, .149, .089), [.036, .032, .052], 7);
    }
  });
}

function socket(k: BodyKit) {
  const pin: V = [.736, 2.757, 2.087], n = k.pick(20, 10, 6);
  k.tube(chrome, [.736, 2.611, 2.087], pin, .206, .191, n);
  k.tube(nickel, pin, [.736, 2.834, 2.087], .18, .105, n);
  if (!k.lod) for (let j = 0; j < 6; j++) {
    const t = j * tau / 6;
    k.bolt([pin[0] + .165 * Math.cos(t), 2.781, pin[2] + .165 * Math.sin(t)], [0, 1, 0], .016);
  }
}

function tub(k: BodyKit) {
  const nose: Section[] = [
    [-2.702, 2.134, 2.483, .356, .121], [-2.685, 2.117, 2.565, .538, .146], [-2.565, 2.118, 2.633, .84, .214],
    [-2.317, 2.118, 2.676, 1.142, .218], [-1.934, 2.166, 2.709, 1.316, .2], [-1.423, 2.283, 2.744, 1.362, .18],
    [-.894, 2.334, 2.776, 1.231, .178], [-.766, 2.342, 2.705, .976, .136],
  ];
  enamel(k, nose);
  enamel(k, [
    [.779, 2.321, 3.026, 1.258, .137], [1.044, 2.23, 3.205, 1.386, .12],
    [1.517, 2.224, 2.943, 1.386, .168], [1.941, 2.225, 2.789, 1.311, .152],
    [2.277, 2.255, 2.674, 1.137, .144], [2.503, 2.263, 2.618, .812, .116], [2.563, 2.273, 2.584, .461, .083],
  ]);
  k.both(s => {
    const side: Section[] = [
      [-2.551, 2.183, 2.529, .138, .121, .613], [-2.318, 2.235, 2.759, .269, .177, .862],
      [-1.92, 2.259, 2.97, .345, .231, 1.018], [-1.514, 2.258, 3.042, .334, .246, 1.119],
      [-1.156, 2.264, 2.971, .293, .187, 1.187], [-.868, 2.27, 2.806, .203, .151, 1.244],
      [-.615, 2.274, 2.637, .16, .132, 1.286], [-.403, 2.284, 2.573, .154, .11, 1.306],
      [.046, 2.281, 2.594, .146, .111, 1.307], [.319, 2.28, 2.703, .151, .099, 1.305],
      [.585, 2.279, 3.008, .159, .125, 1.288], [.861, 2.274, 3.231, .162, .143, 1.258],
      [1.144, 2.278, 3.294, .183, .149, 1.23], [1.483, 2.284, 3.176, .192, .173, 1.203],
      [1.831, 2.284, 2.937, .177, .128, 1.125], [2.309, 2.286, 2.605, .141, .126, .903],
    ];
    wing(k, s, side);
    k.box('mirror', [s * 1.402, 2.765, 1.147], [.077, .307, .434], k.lod ? 0 : .026);
    k.number(face(s), [s * 1.446, 2.765, 1.147], .389);
  });
  bench(k);
  // Lift the back of the tub by the bright handle.
  if (k.lod !== 2) {
    k.path(chrome, [[-.457, 2.654, 2.324], [-.457, 2.782, 2.347], [-.383, 2.824, 2.351],
      [.383, 2.824, 2.351], [.457, 2.782, 2.347], [.457, 2.654, 2.324]], .029, k.lod ? 6 : 9);
    k.both(s => {
      const x = s * .457;
      k.tube(nickel, [x, 2.611, 2.32], [x, 2.694, 2.335], .068, .047, k.lod ? 7 : 12);
    });
  }
  socket(k);
  escutcheon(k);
}

export default {
  id: 'nobumping', name: 'Slight Bump', frames: ['stilts'],
  line: 'One token should see you home.',
  paint: ['#d20c3b', '#fff3c2', '#77e2ef'],
  engine: 'hum',
  horn: [
    [0, .059, 1860, 725, .23, 'clack'], [.011, .224, 2865, 2741, .39, 'ring'],
    [.091, .148, 1927, 1871, .29, 'ring'], [.146, .103, 1714, 1646, .186, 'ring'],
    [.208, .111, 338, 82, .62, 'clack'], [.226, .182, 121, 52, .57, 'thump'],
    [.232, .115, 3027, 661, .13, 'noise'], [.241, .429, 85, 256, .141, 'whine'],
  ],
  draw(k) {
    k.loft(nickel, [[-2.665, 2.24, 2.326, .571], [-2.214, 2.24, 2.331, 1.251],
      [-1.146, 2.24, 2.331, 1.379], [1.89, 2.24, 2.331, 1.359], [2.52, 2.24, 2.332, .656]], 1);
    // A long lever gives the rubber several centimetres of travel fore and aft.
    k.spring('ring', [0, 6.282, 0], {
      axis: [1, 0, -.063], force: [.003, -.005, -.004], hz: 4.6, damping: .224, limit: .016,
      move: m => -.0032 * m.knockSpeed * Math.max(0, 1 - m.knock / .091),
    }, () => bumper(k));
    k.spring('tub', [0, 2.374, 0], {
      parent: 'ring', seatOffset: [0, -.16, 0], axis: [1, 0, -.24], force: [.012, -.013, -.014], hz: 2.61, damping: .241, limit: .024,
      move: m => -.0046 * m.knockSpeed * Math.max(0, 1 - m.knock / .154),
    }, () => tub(k));
    slot(k);
    skirt(k);
    pole(k);
    steering(k);
    passenger(k);
  },
} satisfies Body;
