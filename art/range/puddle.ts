/** A long-legged single with a half-read road book behind the flyscreen. */
import { type V, type UV, X, Y, Z, plus, mul, steps } from './press.ts';
import { bolt, brushed, headlight, shedPrint } from './shed_fittings.ts';
import { rail, front } from './open.ts';
import { arm, axes, bars, blue, board, body, bright, clocks, crosser, cycle, dark, fork, gold, hide, label, paint, plate, rubber, shell, sides, white } from './motorcycle.ts';

const head: V = [0, 1.091, -.74], tail: V = [0, .915, 1.009];
const { sin, cos, PI } = Math;
await cycle('puddle', { ...crosser, helmets: ['cross', 'trail'],
  shade: [[.281, .808, .171], [.102, .476, .103], [-.212, .857, .093], [-.612, .849, .092]],
}, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(24, 14, 8);
  // A saddle tank, low on both sides, rising behind the steering head. A narrow waist for the rider's knees.
  // Each half has its own centre seam so the lettering cannot fold over the spine or the tip of the tank.
  for (const s of sides) {
    const stripe: UV = ([, y, z]) => [Math.max(.006, Math.min(.493, .25 - s * (z + .277) * .813)), .03 + (1.062 - y) * .91];
    shell(p, body, paint, [[-.539, .046, .829, .897], [-.49, .134, .724, .956], [-.411, .192, .597, 1.024], [-.308, .208, .54, 1.046],
    [-.214, .205, .551, 1.043], [-.118, .17, .6, .993], [-.014, .12, .69, .917], [.139, .088, .812, .885], [.165, .01, .821, .827]], stripe, .62, s < 0 ? [-PI, 0] : [0, PI]);
  }
  shell(p, body, 'interior', [[-.142, .044, .961, 1.006], [-.085, .086, .877, .983], [.065, .104, .821, .923], [.19, .119, .819, .913],
    [.352, .127, .824, .925], [.571, .137, .883, .985], [.708, .117, .929, .996], [.744, .017, .955, .965]], hide, .49);
  shell(p, body, paint, [[.25, .085, .813, .854], [.485, .163, .719, .911], [.715, .165, .728, .982], [.887, .123, .861, .973],
    [1.014, .104, .924, .961], [1.033, .025, .94, .953]], blue, .52);
  shell(p, bars, paint, [[-1.109, .001, .849, .853], [-1.072, .067, .823, .861], [-.971, .087, .821, .867], [-.798, .086, .852, .902],
    [-.635, .069, .836, .893], [-.53, .058, .775, .816], [-.474, .034, .724, .736]], ([x, , z]) => [.49, .44 - Math.abs(x) * 3.94 + (z + .8) * .19], .62);
  if (fine) {
    for (const s of sides) {
      bolt(p, bars, [s * .045, .901, -.792], Y);
      bolt(p, bars, [s * .045, .893, -.64], Y);
    }
  }
  p.lathe(body, dark, [0, 1.043, -.224], Y, [[0, .061], [.016, .053], [.017, .001]], n);
  p.tube(body, bright, [0, 1.06, -.224], [0, 1.066, -.224], .039, 14, true);
  if (fine) {
    p.box(body, dark, [0, 1.069, -.224], [.071, .009, .012], .003);
    for (const a of steps(6, 0, PI * 2).slice(1)) bolt(p, body, [.047 * sin(a), 1.06, -.224 + .047 * cos(a)], Y, .004);
  }
  // Belly pan, crankcase and finned barrel.
  shell(p, body, dark, [[-.425, .077, .405, .454], [-.367, .128, .292, .417], [-.264, .144, .273, .362], [.11, .129, .286, .364], [.153, .07, .31, .347]]);
  if (!far) {
    const skid = [[-.417, .082, .438], [-.394, .111, .327], [-.271, .145, .267], [.097, .13, .275], [.157, .094, .306]];
    for (const s of sides) {
      const axis = mul(X, s);
      p.skin(body, bright, [0, 1], skid.map((_, i) => i), (u, i) => {
        const [z, x, y] = skid[i]; return [s * (x + u * .008), y + u * .069, z];
      }, axis, brushed);
      for (const z of [-.243, -.153, -.063, .027]) {
        const x = .15 - .043 * (z + .243);
        p.box(body, rubber, [s * x, .304, z], [.008, .026, .049], fine ? .003 : 0, undefined, axes(.34));
      }
      bolt(p, body, [s * .151, .303, -.279], axis, .006);
      p.tube(body, bright, [s * .095, .39, -.399], [s * .125, .299, -.317], .01);
    }
  }
  p.box(body, dark, [-.012, .436, -.037], [.3, .248, .35], fine ? .061 : 0);
  p.tube(body, dark, [0, .446, -.114], [0, .682, -.197], .133, n);
  if (p.lod < 2) for (let i = 0; i < (fine ? 8 : 4); i++) {
    const y = i * (fine ? .02 : .04);
    p.tube(body, 'disc', [0, .477 + y, -.117 - .34 * y], [0, .486 + y, -.12 - .34 * y], .148, n);
  }
  p.box(body, dark, [0, .691, -.334], [.271, .264, .079], 0, undefined, axes(.21));
  if (fine) for (let i = 0; i < 15; i++) p.tube(body, 'disc', [(i - 7) * .016, .565, -.401], [(i - 7) * .016, .807, -.352], .004);
  for (const s of sides) {
    const axis = mul(X, s), cover: V = [.128 * s, .432, -.016];
    p.lathe(body, 'disc', cover, axis, [[0, .116], [.027, .111], [.039, .092], [.041, .002]], n);
    p.lathe(body, dark, cover, axis, [[.041, .067], [.047, .061], [.048, .003]], n);
    if (fine) for (const a of steps(8, 0, PI * 2).slice(1)) {
      const at = plus(cover, [s * .029, sin(a) * .099, cos(a) * .099]);
      bolt(p, body, plus(at, axis, .007), axis, .006);
    }
    if (fine) {
      p.lathe(body, bright, cover, axis, [[.045, .052], [.05, .047], [.052, .044], [.052, .021]], 18, brushed);
      bolt(p, body, plus(cover, axis, .055), axis, .014);
      bolt(p, arm, [s * .144, .34, .745], axis, .021);
      bolt(p, body, [s * .147, .475, .138], axis, .018);
      for (const d of sides) p.box(fork, paint, [s * .132, .52 + d * .08, -.708 + d * .032], [.009, .014, .044], .003, blue, axes(.385));
      for (const x of [.277, .41]) bolt(p, bars, [s * x, 1.194, -.455], front, .005);
    }
    rail(p, body, 'brass', .021, [[.11 * s, .452, .149], [.101 * s, .764, -.046], [.084 * s, .942, -.443]]);
    rail(p, body, dark, .021, [[.109 * s, .376, .162], [.133 * s, .682, .368], [.108 * s, .912, .737]]);
    rail(p, body, bright, .015, [[.088 * s, .83, -.04], [.119 * s, .822, .381], [.105 * s, .929, .81]]);
    p.box(body, dark, [.176 * s, .365, .056], [.14, .028, .086], fine ? .006 : 0);
    if (fine) for (let j = 0; j < 5; j++) p.box(body, 'disc', [.19 * s, .38, .023 + j * .016], [.108, .009, .006]);
    const axisAt: V = [.105 * s, .34, .745];
    p.box(arm, 'disc', [.111 * s, .409, .443], [.046, .077, .635], fine ? .015 : 0, undefined, axes(.22));
    p.tube(arm, dark, plus(axisAt, X, -.05), plus(axisAt, X, .04), .031, far ? 4 : 10, !far);
    p.tube(body, bright, [s * .095, .475, .138], [s * .145, .475, .138], .035, far ? 4 : 10, !far);
    // White plates outside the rear tank and a pair of guards wrapped over the lower fork.
    // The high pipe runs along the right. Standoffs keep both the number and its backing outside it.
    const at: V = [s > 0 ? .255 : -.169, .838, .6];
    if (!far) for (const d of sides) {
      const pin = plus(at, [0, .086 - .017 * d, .01 + .139 * d]);
      if (s > 0) p.tube(body, dark, plus(pin, X, -.13), plus(pin, X, -.01), .009);
      bolt(p, body, plus(pin, axis, .013), axis, .005);
    }
    p.box(body, paint, at, [.023, .226, .339], fine ? .01 : 0, white, axes(.125));
    plate(p, body, plus(at, axis, .012), [0, .04 * s, -.318 * s], [0, .201, .025], board);
    p.tube(fork, 'rim', [s * .096, .36, -.749], [s * .096, .638, -.639], .035, far ? 4 : 9, !far);
    p.box(fork, paint, [s * .098, .491, -.723], [.063, .289, .051], p.lod ? 0 : .02, white, axes(.385));
    p.box(fork, paint, [s * .132, .52, -.708], [.008, .12, .046], 0, gold, axes(.385));
    rail(p, bars, bright, .01, [[s * .421, 1.194, -.322], [s * .437, 1.2, -.414], [s * .247, 1.201, -.441], [s * .206, 1.173, -.395]]);
    p.box(bars, paint, [s * .347, 1.207, -.427], [.193, .079, .049], fine ? .023 : 0, gold, axes(-.24));
    p.box(bars, paint, [s * .348, 1.232, -.454], [.132, .012, .009], 0, blue);
    if (fine) {
      rail(p, bars, rubber, .006, [[s * .26, 1.178, -.33], [s * .176, 1.127, -.486], [s * .128, 1.01, -.497], [s * .091, .8, -.545]]);
      if (s > 0) for (const z of [.168, .241, .314, .387, .46]) p.tube(body, rubber, [-.11, .915 + .1 * (z - .18), z], [.11, .915 + .1 * (z - .18), z], .006);
    }
  }
  // Chain and monoshock.
  p.lathe('wheel_RR', 'brass', [0, .34, .745], mul(X, -1), [[.081, .057], [.081, .136], [.087, .136], [.087, .057]], n);
  for (const s of sides) p.tube(arm, dark, [-.086, .475 + s * .05, .138], [-.086, .34 + s * .131, .745], .01);
  p.tube(body, bright, [0, .454, .301], [0, .823, .155], .032, 9);
  if (!far) {
    // One continuous coil around the damper. The bottom end is tucked inside the swinging arm.
    const spring = (t: number, a: number): V => [cos(t) * cos(a), .371 * sin(t) * cos(a) + .929 * sin(a), .929 * sin(t) * cos(a) - .371 * sin(a)];
    const end = 18 * PI;
    p.skin(body, 'caliper', steps(fine ? 180 : 81, 0, end), steps(fine ? 7 : 4, 0, 2 * PI),
      (t, a) => plus(plus([0, .497 + .259 * t / end, .284 - .103 * t / end], spring(t, 0), .048), spring(t, a), .008), spring);
  }
  if (fine) {
    // Paired links, rivets, and the teeth of the rear sprocket.
    for (const s of sides) {
      const rise = -.135 + .081 * s, angle = Math.atan2(-rise, .607);
      for (const t of steps(32, 0, 1).slice(1)) {
        const at: V = [-.096, .475 + s * .05 + t * rise, .138 + .607 * t];
        p.box(arm, 'disc', at, [.004, .013, .018], 0, undefined, axes(angle));
        p.tube(arm, bright, at, plus(at, X, -.005), .0036, 5, true);
      }
    }
    for (const t of steps(42, 0, 2 * PI).slice(1)) p.box('wheel_RR', 'brass', [-.085, .34 + .136 * cos(t), .745 + .136 * sin(t)], [.007, .014, .012], 0, undefined, axes(t));
    for (const t of steps(9, 0, 2 * PI).slice(1)) {
      const at: V = [-.087, .34 + .092 * cos(t), .745 + .092 * sin(t)];
      p.tube('wheel_RR', dark, at, plus(at, X, -.004), .019, 11, true);
    }
    p.box(arm, rubber, [-.105, .493, .534], [.04, .025, .344], .01, undefined, axes(.08));
    rail(p, fork, dark, .005, [[-.081, .383, -.639], [-.123, .449, -.667], [-.119, .703, -.594], [-.127, .828, -.61], [-.1, .988, -.525]]);
    rail(p, arm, rubber, .005, [[.121, .49, .163], [.134, .479, .283], [.136, .403, .698], [.075, .387, .853]]);
  }
  // The high exhaust passes under the rider's heel before it climbs back to the tail.
  rail(p, body, 'brass', .028, [[.118, .561, -.172], [.165, .541, -.298], [.161, .393, -.294], [.149, .329, -.163], [.151, .325, .165], [.152, .577, .373], [.169, .711, .542]]);
  const pipe: V = [.171, .686, .502], out: V = [0, .382, .924];
  p.lathe(body, 'disc', pipe, out, [[0, .03], [.047, .063], [.336, .067], [.399, .044], [.46, .03]], n);
  p.lathe(body, bright, pipe, out, [[.043, .06], [.059, .065], [.331, .068], [.352, .062]], n, brushed);
  for (const k of [.086, .297]) {
    p.lathe(body, dark, pipe, out, [[k, .069], [k + .02, .069]], n);
    bolt(p, body, plus(plus(pipe, out, k + .01), X, .071), X);
  }
  p.lathe(body, bright, pipe, out, [[.445, .034], [.461, .033], [.466, .029], [.461, .025]], n);
  p.lathe(body, rubber, pipe, out, [[.461, .029], [.462, .001]], n);
  p.box(body, rubber, [0, .855, .98], [.158, .189, .018], 0, undefined, axes(-.26));
  p.box(body, dark, plus(tail, Z, -.015), [.175, .071, .05], fine ? .012 : 0);
  p.box(body, 'lamp_tail', tail, [.161, .056, .043], fine ? .016 : 0);
  p.box(body, 'lamp_brake', plus(tail, Z, .025), [.111, .031, .011]);
  if (fine) {
    p.box(body, 'lamp_glass', plus(tail, Z, .017), [.165, .058, .033], .014);
    for (const x of [-.068, .068]) bolt(p, body, plus(tail, [x, 0, .025]), Z, .004);
  }
  plate(p, body, [0, .831, 1.007], [.15, 0, 0], [0, .053, -.014], label);
  // A clear tower with twin stacked lenses and the strip of paper the rider winds on.
  shell(p, bars, paint, [[-.722, .106, .962, 1.166], [-.693, .154, .911, 1.225], [-.613, .153, .927, 1.226], [-.544, .128, .978, 1.09]], white);
  p.box(bars, dark, [0, 1.049, -.712], [.182, .261, .037], far ? 0 : .017);
  headlight(p, bars, head, .067);
  headlight(p, bars, [0, .971, -.74], .044, bright, 'lamp_drive');
  if (fine) for (const s of sides) {
    bolt(p, bars, [s * .076, 1.151, -.733], front);
    bolt(p, bars, [s * .076, .951, -.733], front);
    for (const y of [1.006, 1.033, 1.06]) p.box(bars, paint, [s * .103, y, -.714], [.02, .014, .009], .003, gold, axes(.13));
  }
  const edge = (s: number, t: number): V => [s * (.166 - .019 * t), 1.097 + .357 * t - .04 * s * s, -.763 + .208 * t + .071 * s * s];
  const rows = steps(p.count(14, 8, 4), -1, 1);
  p.skin(bars, 'glass', rows, 2, edge, front);
  for (const s of sides) {
    rail(p, bars, dark, .006, [edge(s, 0), edge(s, 1)]);
    if (fine) for (const t of [.11, .457]) {
      const a = edge(.903 * s, t);
      bolt(p, bars, plus(a, Z, -.003), front, .007);
      p.tube(bars, bright, a, [s * .089, 1.159 + .13 * t, -.578], .007, 7);
    }
  }
  rail(p, bars, rubber, .004, rows.map(s => edge(s, 1)));
  p.box(bars, paint, [0, 1.238, -.679], [.24, .154, .024], far ? 0 : .009, white, axes(.501));
  plate(p, bars, [0, 1.247, -.695], [-.24, 0, 0], [0, .134, .074], board);
  clocks(p, [0, 1.236, -.501], .047);
  p.box(bars, rubber, [0, 1.326, -.546], [.189, .098, .061], far ? 0 : .008, undefined, axes(-.42));
  plate(p, bars, [0, 1.34, -.516], [.162, 0, 0], [0, .078, -.035], (_, u, v) => [u, .5 + .5 * v], 'dash');
  if (!far) for (const s of sides) p.tube(bars, dark, [.088 * s, 1.324, -.545], [.109 * s, 1.324, -.545], .021, 9, true);
});

shedPrint('puddle');
