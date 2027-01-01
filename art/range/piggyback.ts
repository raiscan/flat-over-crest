/** One hub motor between the rider's boots. The number goes on the navigator. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CAR_SPEC, CO_DRIVERS } from '../../src/contracts.ts';
import { crew, crewMaterials } from './crew.ts';
import { Press, type V, type UV, X, Y, Z, mul, plus, steps } from './press.ts';
import { light, type Suit } from './onesies/suit.ts';
import { hen } from './onesies/hen.ts';
import { pig } from './onesies/pig.ts';
import { feathers } from './onesies/feathers.ts';
import { hooves } from './onesies/hooves.ts';
import { axes, blue, body, bright, dark, gold, paint, plate, rubber, sides, white } from './motorcycle.ts';

const { sin, cos, PI } = Math;
const here = 'assets/car/piggyback/', r = .1525, axle: V = [0, r, 0], rear: V = [0, .139, .368];
const typ: UV = (_, u, v) => [.995 * u, .505 + .23 * v], flag: UV = (_, u, v) => [u, .746 + .109 * v];
const bib: UV = (_, u, v) => [.585 * u, .498 * v], note: UV = (_, u, v) => [.595 + .405 * u, .497 * v];
const grip: UV = ([x, , z]) => [.5 + x / .22, .5 + (Math.abs(z) - .27) / .182];
mkdirSync(here + 'tex', { recursive: true });

function board(p: Press) {
  const tire = 'hub', fine = p.lod === 0, far = p.lod === 2, n = p.count(48, 24, 12);
  p.node(body, axle); p.node(tire, axle);
  p.lathe(tire, 'tyre', axle, X, far ? [[-.089, .079], [-.079, r], [.079, r], [.089, .079]] :
    [[-.088, .077], [-.089, .113], [-.084, .134], [-.061, .144], [0, .146], [.061, .144], [.084, .134], [.089, .113], [.088, .077]], n, ([x], a) => [x * 2.6 + .5, a]);
  if (!far) for (let i = 0; i < n / 2; i++) for (const s of sides) {
    const a = (i + s * .15) * 4 * PI / n, d = axes(a);
    p.box(tire, rubber, plus([s * .041, r, 0], d[1], .145), [.074, .014, fine ? .034 : .066], 0, undefined, d);
  }
  for (const s of sides) {
    const ax = mul(X, s), x = s * .103;
    p.lathe(tire, dark, axle, ax, [[.061, .08], [.085, .082], [.087, .066], [.084, .05], [.085, .001]], n);
    if (!far) {
      p.lathe(tire, paint, axle, ax, [[.086, .079], [.088, .076], [.088, .071]], n, gold);
      p.lathe(tire, bright, axle, ax, [[.086, .069], [.087, .067]], n);
      p.lathe(tire, paint, axle, ax, [[.085, .047], [.089, .043], [.089, .032]], n, white);
      for (let i = 0; i < 12; i++) {
        const a = i * PI / 6, pt: V = [.085 * s, r + .059 * cos(a), .059 * sin(a)];
        p.tube(tire, bright, pt, plus(pt, ax, .003), .004, 6, true);
        if (fine) p.skin(tire, rubber, [a+.11, a+.27, a+.4], [.052,.065], (t, h) =>
          [s * .087, r + h * cos(t), h * sin(t)], ax);
      }
    }
    // The extrusions take the hits. Neither bumper projects beyond their ends.
    p.box(body, paint, [x, .147, 0], [.027, .057, .514], far ? 0 : .006, blue);
    p.box(body, dark, [.095 * s, .149, 0], [.026, .063, .063], far ? 0 : .009);
    if (!far) {
      p.lathe(body, dark, axle, ax, [[.115, .029], [.12, .027], [.121, .001]], n / 2);
      p.lathe(body, bright, axle, ax, [[.12, .017], [.126, .016], [.126, .005]], 6);
      p.lathe(body, paint, axle, ax, [[.12, .024], [.122, .021]], n / 2, gold);
    }
    for (const end of sides) {
      p.box(body, paint, [x, .158, .298 * end], [.027, .056, .135], far ? 0 : .007, blue, axes(-end * .164));
      if (!far) {
        plate(p, body, [.117 * s, .146, .172 * end], [0, 0, -.134 * s], [0, .034, 0], end * s > 0 ? typ : flag);
        p.box(body, paint, [.116 * s, .127, .145 * end], [.003, .004, .215], 0, gold);
        if (fine) for (let i = 0; i < 5; i++) {
          p.box(body, dark, [.117 * s, .158, (.266 + .013 * i) * end], [.002, .023, .008], 0, undefined, axes(.29 * end));
        }
      }
      if (fine) for (const z of [.04, .079, .25, .335]) {
        const pt: V = [s * .116, .147 + Math.max(0, z - .234) * .16, z * end];
        p.tube(body, bright, pt, plus(pt, ax, .003), .006, 10, true);
        p.tube(body, rubber, plus(pt, ax, .003), plus(pt, ax, .004), .003, 6, true);
      }
    }
    const face = axes(-s * .079);
    p.box(body, rubber, [0, .14, s * .266], [.198, .054, .197], far ? 0 : .014, undefined, face);
    p.box(body, paint, [0, .172, s * .27], [.236, .024, .193], far ? 0 : .009, white, face);
    p.box(body, 'grip', [0, .185, s * .27], [.216, .009, .176], .004, grip, face);
    for (const end of sides) p.box(body, paint, [end * .108, .192, s * .27], [.012, .013, .168], .004, gold, face);
    p.box(body, dark, [0, .145, s * .357], [.229, .061, .026], far ? 0 : .009);
    if (!far) {
      p.box(body, bright, [0, .145, s * .37], [.199, .032, .004], .001);
      p.box(body, rubber, [0, .145, s * .373], [.193, .027, .004]);
      if (fine) for (const k of sides) {
        const pin: V = [k * .105, .145, s * .37];
        p.tube(body, bright, pin, plus(pin, Z, s * .003), .005, 8, true);
        for (let j = 0; j < 5; j++) {
          p.box(body, rubber, [k * .099, .129, s * (.194 + .03 * j)], [.013, .026, .017], 0, undefined, face);
        }
      }
    }
    const count = fine ? 9 : 1;
    for (let i = 0; i < count; i++) {
      const x = ((i + .5) / count - .5) * .18;
      p.box(body, s < 0 ? 'lamp_head' : 'lamp_tail', [x, .149, s * .376], [.18 / count - .002, .013, .004]);
    }
    if (s > 0) p.box(body, 'lamp_brake', plus(rear, Z, .008), [.179, .005, .004]);
  }
}

// Brushed elastic follows the back of the hood between the two visor hinges.
// One row of the narrow woven sheet and one name tape belong to each animal.
const pile = (suit: Suit) => suit === hen ? 'curl' : suit.cloth.hood;
function trim(p: Press, suit: Suit) {
  const i = CO_DRIVERS.indexOf(suit.id), head = 'crew_pig_head', jacket = 'crew_pig_chest';
  // The hair band tucks into Gran's curlers at the temples and under Hamish's horns.
  // Ravi needs room for another layer of cloth where the spots are sewn on.
  const curls = suit === hen, horns = suit.id === 'hamish', long = curls || horns;
  const span = curls ? 2.048 : horns ? 1.52 : 1.628;
  const band = (a: number, v: number, reach = 0): V => {
    const r = (curls ? .242 : horns ? .232 : suit.id === 'ravi' ? .15 : .145) + reach;
    const tuck = long ? .039 * (a / span) ** 8 : 0;
    const y = long ? .029 + .032 * cos(a) : .015;
    return [(r - tuck) * sin(a), y + v * .022, (r + (long ? .016 : .021) - tuck) * cos(a) - .002];
  };
  const arc = steps(long ? 32 : 20, -span, span);
  p.skin(head, 'webbing', arc, [-1, 1], band, a => [sin(a), 0, cos(a)],
    (_, a, v) => [.5 + a * (long ? .493 / span : .303), (i + .5 - .452 * v) / 16]);
  for (const s of sides) {
    p.skin(head, suit.cloth.trim, arc, [.94*s, 1.14*s], (a, v) => band(a, v, .0006), a => [sin(a), 0, cos(a)]);
    if (horns) {
      const horn: V = [s * .277, .113, .014];
      p.lathe(head, 'chestnut', horn, mul(X, s), [[-.022, .064], [-.016, .067], [.015, .063], [.021, .059]], 12);
      p.lathe(head, paint, horn, mul(X, s), [[-.012, .068], [.011, .065]], 12, gold);
    } else if (curls) {
      const hinge: V = [s * .15, .039, -.183];
      p.tube(head, 'brass', hinge, plus(hinge, Z, -.013), .011, 8, true);
      p.tube(head, 'claret', plus(hinge, Z, -.013), plus(hinge, Z, -.015), .006, 6, true);
    } else p.lathe(head, bright, [s * .152, .016, -.01], mul(X,s), [[0, .013], [.002, .011], [.002, .007]], 12);
    p.box(head, suit.cloth.trim, [s * .046, .105, -.166], [.008, .043, .005]);
    for (const y of [.091, .119]) {
      const at: V = [s * .046, y, -.169];
      p.tube(head, bright, at, plus(at, Z, -.003), .0036, 6, true);
    }
    for (const y of [.177, .406]) {
      p.lathe(jacket, paint, [s * .136, y, .136], Z, [[0, .009], [.003, .008], [.004, .001]], 8, gold);
    }
  }
  plate(p, jacket, [0, .392, .1375], [.217, 0, 0], [0, .045, 0],
    (_, u, v) => [(2 + (i % 7) * 73 + u * 69) / 512, ((i < 7 ? 445 : 491) + v * 19) / 512]);
}

function reader(p: Press, suit: Suit) {
  const jacket = 'crew_pig_chest', fine = !p.lod;
  suit.draw(p);
  if (suit !== pig) light(p);
  p.box(jacket, 'wool', [0, .292, .129], [.312, .269, .012], .005);
  plate(p, jacket, [0, .292, .136], [.313, 0, 0], [0, .271, 0], bib);
  p.box('notes', 'serge', [0, 0, 0], [.357, .221, .021], .005);
  for (const s of sides) {
    p.box('notes', 'paper', [.088 * s, 0, .015], [.164, .211, .014], .004);
    plate(p, 'notes', [.088 * s, 0, .023], [.16, 0, 0], [0, .204, 0], note);
  }
  if (fine) for (let i = 0; i < 13; i++) p.tube('notes', bright, [-.016, .091 - .015 * i, .026], [.016, .091 - .015 * i, .026], .003);
  // Sew the extras in the joints' own coordinates before crew puts the figure in its seated pose.
  if (fine) trim(p, suit);
  crew(p, 'pig', 'onesie', { cloth: suit.cloth });
  // Follow the coloured panels already sewn round the hood. The dyes also
  // belong to the crew's common body, so only give the helmet a texture chart.
  if (fine) for (const part of p.node('crew_pig_head').parts) if (part.material === pile(suit)) {
    const a = part.position;
    part.uv = new Float32Array(2 * a.length / 3);
    for (let v = 0, t = 0; v < a.length; v += 3) {
      part.uv[t++] = 4.8 * a[v] + 3.9 * a[v + 2];
      part.uv[t++] = -5.2 * a[v + 1] + 1.3 * a[v + 2];
    }
  }
}

const base = JSON.parse(readFileSync('assets/car/knucklebone/tex/materials.json', 'utf8'));
const paper = { base: [.96, .88, .68], roughness: .78 };
function make(suit: Suit) {
  const used = new Set<string>(), original = suit === pig;
  const path = original ? here + 'car' : 'assets/onesies/' + suit.id;
  for (const lod of [0, 1, 2]) {
    const p = new Press(lod);
    if (original) {
      board(p); crew(p, 'driver', 'rally', { stripe: [.15, .94], flatBoots: true });
    }
    reader(p, suit);
    if (!original) p.nodes.delete('notes'); // Keep the pilot's copy on the board, including its cord.
    for (const node of p.nodes.values()) for (const part of node.parts) used.add(part.material);
    p.write(path + (lod ? '_lod' + lod : '') + '.glb');
    console.log(suit.id, lod, p.nodes.size, 'parts', [...p.nodes.values()].reduce((n, node) => n + node.parts.reduce((m, a) => m + a.index.length / 3, 0), 0), 'triangles');
  }
  const table = { ...base, ...crewMaterials, ...suit.dyes, paper,
    webbing: { roughness: .81, textures: { color: 'webbing.webp', normal: 'webbing_nrm.jpg' } },
    grip: { roughness: .84, textures: { color: 'grip.webp', normal: 'grip_nrm.jpg' } } };
  table[pile(suit)] = { ...table[pile(suit)], textures: { normal: 'felt_nrm.jpg' } };
  for (const key of Object.keys(table)) if (!used.has(key)) delete table[key];
  for (const key of used) if (!table[key]) throw Error(key);
  writeFileSync(original ? here + 'tex/materials.json' : path + '.json', JSON.stringify(table, null, 1));
}

const wanted = Bun.argv.slice(2);
if (wanted.length) {
  mkdirSync('assets/onesies', { recursive: true });
  for (const id of wanted) {
    const suit = [hen, ...feathers, ...hooves].find(s => s.id === id);
    if (!suit) throw Error('Unknown suit ' + id);
    make(suit);
  }
} else {
  make(pig);
  const proxy = new Press(2);
  proxy.box(body, rubber, [0, .141, 0], [.24, .07, .74]);
  proxy.tube(body, rubber, [-.089, r, 0], [.089, r, 0], r, 12, true);
  proxy.write(here + 'car_proxy.glb');
  if (Bun.spawnSync(['python3', 'art/range/piggyback_print.py', ...CO_DRIVERS], { stderr: 'inherit' }).exitCode) throw Error('paint');
  await Bun.write(here + 'car.json', JSON.stringify({ eye: CAR_SPEC.piggyback.eye, lamps: { head: [[0, 2.269, -.115]], drive: [] }, exhaust: [], brake: [rear] }, null, 1));
}
