/** A six hung between two triangles of tube. The cam covers are the top of the tank. */
import { quad, guard, badge } from './quad.ts';
import { bars, blue, board, body, bright, dark, label, paint, pipe, plate, rubber, shell, sides, white } from './motorcycle.ts';
import { rail } from './open.ts';
import { bolt, brushed, pressing, saddle } from './shed_fittings.ts';
import { type V, X, Y, Z, mul, plus } from './press.ts';

await quad('six', [.314, .626, -1.397], [.188, 1.111, 1.436], p => {
  const n = p.count(24, 12, 7), near = !p.lod, far = p.lod === 2;
  const bends = p.count(13, 7, 4), round = p.count(9, 6, 4);
  const tube = (a: V, b: V, r: number, m = 'red') => p.tube(body, m, a, b, r, p.count(10, 6, 4), !far);
  // The six. Each pipe changes colour at the flange, the first bend and the collector.
  p.box(body, 'graphite', [0, .582, -.416], [.426, .617, .847], .073);
  p.box(body, 'alloy', [0, .757, -.417], [.462, .189, .819], .026);
  p.box(body, dark, [0, .886, -.417], [.487, .064, .834], .015);
  for (const s of sides) {
    p.box(body, 'red', [s * .119, .91, -.419], [.173, .113, .833], .035);
    if (!far) for (const d of [-.04, 0, .04]) p.box(body, bright, [s * .119 + d, .967, -.417], [.009, .009, .748]);
    if (!far) for (const y of [.664, .694, .825, .854]) p.box(body, bright, [s * .219, y, -.42], [.044, .013, .807]);
  }
  p.box(body, 'graphite', [.214, .563, -.458], [.03, .174, .488], .014);
  plate(p, body, [.231, .568, -.458], [0, 0, -.448], [0, .157, 0], (_, u, v) => [.005 + .485 * u, .222 + .277 * v]);
  for (const z of [-.776, -.144]) {
    p.lathe(body, 'alloy', [.205, .506, z], [1, 0, 0], [[0, .107], [.03, .107], [.056, .084], [.058, .02], [.058, .001]], n);
    if (near) for (let j = 0; j < 8; j++) {
      const a = Math.PI * j/4, y = .506 + .093 * Math.cos(a), u = z + .093 * Math.sin(a);
      bolt(p, body, [.25, y, u], X, .008);
    }
  }
  for (let j = 0;j < 4;j++) p.box(body, 'alloy', [.223, .354 + j * .022, -.449], [.025, .009, .446]);
  // Six-speed box below the seat. Two bevel boxes and the rear propeller shaft between them.
  p.box(body, 'alloy', [0, .481, .174], [.354, .324, .414], .073);
  for (const z of [.615, 1.365]) {
    p.lathe(body, 'graphite', [0, .351, z], Z, [[-.132, .044], [-.077, .107], [.03, .117], [.098, .088], [.117, .046]], n);
    tube([-.189, .351, z], [.189, .351, z], .076, 'alloy');
    for (const s of sides) {
      tube([s * .175, .351, z], [s * .254, .351, z], .066, 'graphite');
      tube([s * .228, .822, z-.047], [s * .242, .387, z], .028, bright);
    }
  }
  tube([0, .363, .27], [0, .349, 1.366], .043, bright);
  for (const z of [.473, .752, 1.228]) tube([0, .359, z-.023], [0, .359, z + .023], .06, 'bronze');
  for (let i = 0;i < 6;i++) {
    const z = -.743 + i * .129, end = -.431 + i * .04;
    tube([0, .904, z], [0, .96, z], .034, 'graphite');
    tube([0, .956, z], [0, .969, z], .019, 'alloy');
    if (!far) for (const s of sides) {
      tube([s * .226, .86, z], [s * .226, .93, z], .012, bright);
      bolt(p, body, [s * .226, .934, z], Y, .011);
    }
    if (near) pipe(p, body, rubber, [[0, .972, z], [.048, .994, z], [.155, .989, z + .028], [.202, .938, z + .039], [.238, .81, z + .042]], .005, 11, 5);
    // The bell lips turn back on themselves. It is dark down each throat.
    const base: V = [.216, .764, z], axis: V = [.9085, .4179, 0];
    p.lathe(body, 'bronze', base, axis, [[0, .046], [.069, .046], [.079, .041], [.127, .042]], n);
    if (near) {
      p.lathe(body, dark, base, axis, [[.061, .047], [.073, .049], [.082, .045]], n);
      p.lathe(body, bright, base, axis, [[.031, .047], [.046, .047]], n);
      p.lathe(body, 'titanium', [-.244, .756, z], mul(X, -1), [[.026, .04], [.033, .043], [.061, .042], [.068, .037]], n);
      for (const d of [-.056, .056]) bolt(p, body, [-.264, .756 + d, z], mul(X, -1), .009);
    }
    p.lathe(body, bright, base, axis, far ? [[.094, .04], [.166, .04], [.214, .06], [.207, .043], [.118, .034]] : [[.094, .045], [.154, .04], [.199, .054], [.208, .06], [.217, .06], [.218, .054], [.21, .053], [.178, .038], [.132, .034]], n);
    tube(plus(base, axis, .101), plus(base, axis, .134), .036, 'graphite');
    tube([-.222, .756, z], [-.264, .756, z], .054, 'graphite');
    tube([-.246, .756, z], [-.279, .756, z], .046, bright);
    tube([-.269, .756, z], [-.328, .756, z], .035, 'indigo');
    pipe(p, body, 'temper', [[-.322, .756, z], [-.383, .75, z], [-.425, .707, z + .012], [-.445, .631, z + .029]], .034, bends, round);
    pipe(p, body, 'bronze', [[-.445, .64, z + .026], [-.443, .539, z + .068], [-.421, .437, z + .128], [end, .337, z + .194]], .034, bends, round);
    pipe(p, body, 'titanium', [[end, .346, z + .188], [end, .308, z + .249], [end, .308, .268], [-.28, .366, .437]], .026, bends, round);
    if (near) {
      // The colours of the heat run on over the weld. Each band follows its own pipe and stands clear of it.
      const weld: V = [-.445, .6355, z + .0275], down: V = [.018, -.923, .384];
      p.lathe(body, 'indigo', weld, [.249, .945, -.211], [[-.008, .0368], [.02, .0368], [.022, .034]], 14);
      p.lathe(body, 'indigo', weld, down, [[0, .0368], [.022, .0368]], 14);
      p.lathe(body, bright, weld, down, [[-.004, .0355], [-.001, .0392], [.004, .0392], [.008, .0355]], 14);
      p.lathe(body, 'titanium', weld, down, [[.022, .0368], [.043, .0368], [.045, .034]], 14);
    }
  }
  pipe(p, body, 'titanium', [[-.282, .363, .391], [-.286, .424, .53], [-.303, .678, .865], [-.307, .858, 1.039]], .076, n, 12);
  p.lathe(body, 'graphite', [-.307, .858, .997], Z, [[0, .078], [.089, .109], [.475, .109], [.515, .092]], n);
  for (const z of [1.086, 1.438]) p.lathe(body, bright, [-.307, .858, z], Z, [[0, .111], [.032, .111]], n);
  p.lathe(body, 'temper', [-.307, .858, 1.474], Z, [[0, .105], [.033, .101], [.099, .076], [.144, .084], [.15, .084], [.15, .075], [.07, .063]], n);
  tube([-.307, .858, 1.508], [-.307, .858, 1.549], .067, 'graphite');
  p.box(body, bright, [0, .262, -.224], [.562, .024, 1.609], .009, brushed);
  if (near) {
    // Riveted heat shield above the collector. Leave a dark slot behind each punched louvre.
    p.box(body, dark, [-.401, .295, -.245], [.021, .072, .69], .009);
    p.box(body, bright, [-.418, .295, -.245], [.016, .069, .681], .006, brushed);
    for (let i=0; i<11; i++) {
      const z = -.531 + .057 * i;
      p.box(body, rubber, [-.427, .298, z], [.004, .038, .019], 0, undefined, [X, [0, .902, -.43], [0, .43, .902]]);
    }
    for (const z of [-.565, .077]) bolt(p, body, [-.429, .295, z], mul(X, -1), .007);
    for (const z of [1.101, 1.454]) bolt(p, body, [-.422, .858, z], mul(X, -1), .009);
  }
  // A deep inlet between the tips, in front of two laid-back water radiators.
  shell(p, body, 'graphite', [[-1.421, .23, .33, .376], [-1.366, .315, .338, .42], [-1.26, .334, .41, .586], [-1.057, .34, .307, .657], [-.86, .241, .359, .646]], undefined, .41);
  p.box(body, 'graphite', [0, .5, -1.346], [.464, .239, .089], .024);
  if (!far) for (let j = 0; j < 11; j++) p.box(body, dark, [0, .398 + j * .019, -1.393], [.427, .006, .022]);
  p.box(body, 'graphite', [0, .51, -1.415], [.259, .068, .026], .011);
  plate(p, body, [0, .51, -1.429], [-.237, 0, 0], [0, .058, 0], badge);
  pressing(p, [[-1.441, .135, .576, .582], [-1.39, .266, .554, .618], [-1.247, .29, .61, .69], [-.978, .27, .687, .819], [-.861, .203, .753, .864], [-.817, .184, .816, .856]], guard(-1.422, -.824, .03, .271), .34);
  shell(p, body, paint, [[-1.44, .076, .578, .59], [-1.394, .082, .609, .629], [-1.239, .071, .676, .706], [-.974, .042, .812, .839], [-.853, .024, .851, .872]], white, .34);
  p.box(body, dark, [0, .326, -1.301], [.851, .031, .294], .014);
  for (const s of sides) {
    const x = s * .23;
    rail(p, body, 'red', .024, [[s * .361, .471, -1.218], [x, .297, -.868], [x, .31, .164], [s * .255, .756, .574], [s * .207, 1.086, 1.342]]);
    rail(p, body, 'red', .021, [[x, .307, -1.197], [s * .232, .817, -.839], [s * .208, .928, -.065], [x, .828, .366], [s * .201, 1.051, 1.24]]);
    rail(p, body, 'red', .024, [[s * .228, .292, .198], [s * .272, .352, .645], [s * .24, .46, 1.391], [s * .198, 1.101, 1.307]]);
    for (let i = 0;i < 3;i++) {
      const z = .173 + i * .374;
      tube([x, .846 + i * .063, z], [s * .24, .346 + i * .049, z + .327], .019);
      tube([s * .229, .346 + i * .049, z], [x, .886 + i * .055, z + .327], .018);
    }
    tube([s * .262, .546, -1.221], [s * .263, .703, -.934], .127, 'graphite');
    if (!far) for (let j = 0; j < 12; j++) p.box(body, 'alloy', [s * .374, .55 + j * .021, -1.03 + j * .009], [.019, .01, .323]);
    const panel = (rows: number[][], colour = blue) => pressing(p, rows.map(([z, w, b, t, x]) => [z, w, b, t, x * s]), colour, .34);
    panel([[-1.399, .041, .348, .364, .269], [-1.312, .098, .366, .693, .314], [-1.214, .124, .472, .733, .311], [-.997, .125, .591, .832, .298], [-.814, .048, .749, .863, .252]], white);
    panel([[-1.371, .041, .386, .391, .331], [-1.273, .086, .392, .677, .362], [-1.095, .064, .418, .702, .344], [-.882, .044, .603, .827, .309]], blue);
    p.box(body, 'graphite', [s * .32, .494, -1.365], [.12, .123, .019], .008);
    p.box(body, 'graphite', [s * .314, .626, -1.352], [.16, .154, .062], far ? 0 : .018);
    for (const y of [.572, .684]) bolt(p, body, [s * .378, y, -1.381], mul(Z, -1), .005);
    p.box(body, 'lamp_indicator', [s * .32, .461, -1.379], [.085, .023, .012], near ? .005 : 0);
    // Each wheel gets a thin blade, supported on two stays. Leave the space between them open.
    for (const z of [-.99, .615, 1.365]) {
      const front = z < 0, h = front ? .778 : .755;
      panel([[z - .249, .041, h - .068, h - .061, .54], [z - .093, .145, h + .012, h + .038, .573], [z + .153, .146, h + .018, h + .041, .587], [z + .289, .074, h - .012, h - .002, .63]], guard(z - .249, z + .289, .451, .717));
      panel([[z-.099, .029, h + .009, h + .043, .694], [z + .152, .04, h + .012, h + .048, .697], [z + .298, .014, h-.009, h + .009, .696]], front ? white : blue);
      for (const d of [-.103, .106]) tube([s * .237, .557, z], [s * .534, h + .01, z + d], .012, bright);
    }
    p.box(body, dark, [s * .319, .403, .084], [.264, .038, .318], .012);
    if (!far) for (let j = 0; j < 6; j++) p.box(body, bright, [s * .331, .42, -.04 + j * .05], [.229, .022, .009]);
    // Number boards and the two colour flashes suspended under the tail.
    panel([[.244, .017, .694, .711, .224], [.536, .077, .723, .925, .255], [1.122, .08, .803, 1.072, .275], [1.391, .056, 1.006, 1.156, .249], [1.462, .019, 1.124, 1.142, .204]], blue);
    p.box(body, paint, [s * .35, .927, .755], [.042, .148, .58], .014, white);
    plate(p, body, [s * .373, .927, .755], [0, 0, -s * .569], [0, .151, 0], label);
    p.box(body, paint, [s * .32, 1.066, 1.215], [.053, .244, .276], .022, white);
    plate(p, body, [s * .348, 1.066, 1.215], [0, 0, -s * .267], [0, .216, 0], board);
    p.box(body, 'graphite', [s * .168, 1.104, 1.399], [.129, .103, .051], .012);
    for (const d of sides) bolt(p, body, [s * .35, 1.157, 1.201 + d * .114], mul(X, s));
    for (const z of [-.97, .64, 1.35]) bolt(p, body, [s * .544, z < 0 ? .819 : .796, z], Y, .006);
    const u = s * .392;
    pipe(p, bars, bright, [[u, 1.17, -.311], [s * .481, 1.181, -.327], [s * .471, 1.182, -.424], [s * .261, 1.173, -.432]], .011, 10, 6);
    shell(p, bars, paint, [[-.482, .114, 1.161, 1.192, u], [-.448, .13, 1.136, 1.229, u], [-.414, .112, 1.14, 1.213, u]], blue, .4);
    p.box(bars, paint, [u, 1.189, -.482], [.161, .042, .014], .004, white);
  }
  shell(p, body, 'graphite', [[-.136, .117, .737, .819], [.322, .214, .615, .933], [.647, .218, .735, 1.024], [1.29, .25, .876, 1.068], [1.413, .204, 1.036, 1.142]]);
  saddle(p, [[-.145, .103, .812, .99], [.111, .137, .811, .939], [.303, .133, .823, .94], [.5, .179, .914, 1.021], [.751, .18, .921, 1.039], [.939, .113, .964, 1.048]], 'red');
  shell(p, body, paint, [[.733, .083, 1.017, 1.033], [.835, .229, .981, 1.103], [1.021, .296, 1.019, 1.175], [1.312, .283, 1.081, 1.227], [1.455, .187, 1.127, 1.155]], white, .34);
  shell(p, body, paint, [[.85, .1, 1.05, 1.104], [1.014, .19, 1.122, 1.191], [1.317, .188, 1.146, 1.249], [1.449, .142, 1.138, 1.171]], blue, .33);
  p.box(body, dark, [0, 1.063, 1.405], [.307, .118, .048], .013);
  plate(p, body, [0, 1.063, 1.431], [.283, 0, 0], [0, .095, 0], label);
}, 'cross', {
  alloy: { base: [.322, .346, .375], metallic: .84, roughness: .29 }, red: {base: [.672, .022, .009], metallic: .41, roughness: .27},
  bronze: { base: [.606, .318, .126], metallic: .93, roughness: .26 }, temper: { base: [.168, .132, .293], metallic: .93, roughness: .24 },
  indigo: { base: [.064, .117, .294], metallic: .937, roughness: .226 }, titanium: { base: [.543, .432, .29], metallic: .89, roughness: .27 },
  graphite: { base: [.019, .025, .032], metallic: .48, roughness: .49 },
});
