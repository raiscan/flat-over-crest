/** A narrow tub, a rolled bonnet and a silencer beside the passenger. */
import { hide } from './cabin.ts';
import { type V, X, Y, Z, plus, mul, steps } from './press.ts';
import { sides, body, lamps, black, chrome, dark, paint, tag } from './touring.ts';
import { openCar, side, plan, end, screen, lamp, plate, rail, front } from './open.ts';
import { headlamp, tailLight, nameplate, openTrim, wire, fittings } from './sport.ts';

const { sin, cos, max, PI } = Math, axle = 1.1125;
const nose = -1.617, tail = 1.563, head: V = [.61, .699, -1.267], brake: V = [.628, .436, 1.457];
const width = (z: number) => .525 + .147 * Math.min(0, z - .059) - .044 * max(0, z - 1.36) ** 2 * 24;
const edge = (z: number) => .596 + .073 * Math.min(0, z) - .126 * sin(PI * max(0, Math.min(1, z / .913)));
await openCar({
  cabin: {
    colours: {
      pad: '#113d33', fascia: '#b2b6ae', edge: '#f9c72e', roof: '#282d2c', seat: '#175642', side: '#102a26',
      rim: '#1e2021', glove: '#ffcd42', stitch: '#ffdd74', suit: '#174837', belt: '#f5c235',
    },
    wheel: { radius: .149, grip: .015, spokes: [0, 180, 270], hub: .039, metal: true, band: .057, depth: -.218 },
    clocks: { revs: [.387, .853, -.411, .05], speed: [.275, .853, -.411, .044], ink: '#fff0ca', ground: '#121913',
      needle: '#ff6123', trip: 'drums', small: 'boost' },
    mirror: [.096, 1.191, -.322], roof: [.074, 1.225, -.34], width: .177,
    board(c) {
      // The screen is bolted straight to the rolled top of the scuttle.
      c.pad([.054, .764, -.461], [1.038, .207, .021], 'fascia', .008);
      if (!c.p.lod) c.pad([.054, .869, -.463], [1.04, .026, .042], 'pad', .012);
      // The pots end at the dashboard. Nothing covers them from in front.
      c.clock('rpm', 'chrome', .055); c.clock('speed', 'chrome', .055);
    },
    details(c) {
      const { p } = c, panel = 'interior';
      for (const s of sides)
        c.dial([.139 + s * .035, .829, -.428], .024, [768, s < 0 ? 0 : 256, 256], 'chrome', .038);
      c.trip([-.11, .835, -.42], .107, 0);
      for (const x of [-.394, -.192, .217, .474, .542]) for (const y of [.734, .841]) {
        p.lathe(panel, panel, [x, y, -.451], Z, [[0, .007], [.004, .007], [.005, .001]], 6, hide(4));
        c.pad([x, y, -.445], [.008, .0015, .002], 0);
      }
      // A transverse fold under the scuttle follows the rolled bonnet.
      p.skin(panel, panel, 18, 1, (u, v) => {
        const a = PI * (u - .5);
        return [.054 + .55 * sin(a), .731 + .122 * cos(a) + .015 * v, -.48 + .022 * v];
      }, Y, hide('pad'));
      // Toggle levers sit proud of their turned mounting nuts.
      for (let i = 0; i < 6; i++) {
        const at: V = [-.14 + .037 * i, .778, -.451];
        p.lathe(panel, panel, at, Z, [[0, .012], [.007, .012], [.008, .005]], 6, hide(4));
        p.lathe(panel, panel, plus(at, Z, .006), [0, i === 1 ? -.23 : .41, 1],
          [[0, .004], [.014, .005], [.022, .007], [.023, .001]], 8, hide(i === 5 ? 1 : 0));
      }
      // The ignition key has an ivory bone for a handle.
      const key: V = [.012, .834, -.413];
      c.knob(plus(key, Z, -.03), .022, 0);
      p.lathe(panel, panel, key, Z, [[-.021, .007], [0, .007]], 8, hide(4));
      c.pad(key, [.062, .013, .012], 2, .004);
      for (const s of sides) for (const t of sides)
        p.lathe(panel, panel, plus(key, [.031 * s, .007 * t, 0]), Z,
          [[-.006, .007], [-.004, .011], [.004, .011], [.007, .007], [.007, .0001]], 12, hide(2));
    },
  },
  id: 'knucklebone', tracks: [1.22, 1.301], spokes: 7, scale: .917, head, brake, pods: [[.185, .54, -1.673]],
  plate: 'TW21  KNE', legend: '660    •    TURBO',
  hull: [[nose, .283, .148, .47, .2, .535], [-1.396, .685, .168, .413, .35, .592], [-axle, .698, .005, .528, .346, .616],
    [-.829, .68, .168, .43, .378, .627], [-.726, .415, .14, .531, .32, .638], [-.014, .51, .139, .594, .445, .737],
    [.101, .523, .139, .534, .432, .999], [.199, .523, .139, .515, .4, .743], [.532, .525, .139, .517, .39, .855],
    [.78, .58, .126, .56, .42, 1.066], [.939, .737, .055, .56, .405, 1.015], [axle, .74, .004, .612, .49, .765],
    [1.383, .701, .151, .517, .49, .629], [tail, .482, .205, .57, .441, .608]],
  build(p) {
    openTrim(p, this);
    const fine = !p.lod, cut = p.count(20, 12, 8), bonnet = 'bonnet', boot = 'bootlid';
    const sections = [nose, -1.593, -1.48, -1.329, -1.24, -.997, -.66, -.35, -.193, -.055, .034, .119, .247, .451, .621, .742, .851, .915, 1.082, 1.311, 1.44, 1.526, tail];
    const rise = (z: number) => .108 + .022 * z - .041 * max(0, -z - 1.475) ** 2 * 49;
    const cover = (a: number, z: number): V => [width(z) * sin(a), edge(z) + rise(z) * cos(a), z];
    const arcs = steps(cut, -PI / 2, PI / 2);
    for (const [name, low, high] of [[body, nose, -1.329], [bonnet, -1.329, -.193], [body, -.193, .034]] as const)
      p.skin(name, paint, arcs, sections.filter(z => z >= low && z <= high), cover, Y, plan);
    for (const z of [-1.329, -.193]) rail(p, body, black, .004, arcs.map(a => cover(a, z)));
    const deck = (u: number, z: number): V => [width(z) * u, edge(z) + .024 * (1 - u * u), z];
    p.skin(boot, paint, steps(10, -1, 1), sections.filter(z => z >= .915), deck, Y, plan);
    for (const f of sides) {
      const z = f < 0 ? nose : tail;
      p.skin(body, paint, steps(cut, -1, 1), [0, .13, .5, .94, 1], (u, t) => {
        const [x, y] = f < 0 ? cover(Math.asin(u), z) : deck(u, z);
        return [x * (.96 + .04 * t), .157 + (y - .157) * t, z];
      }, mul(Z, f), end(f));
    }
    p.skin('underbody', 'underbody', [-1, 1], sections, (u, z) => [u * .96 * width(z), .157, z], mul(Y, -1));
    p.box('guard', dark, [0, .147, -.741], [.505, .026, 1.512]);
    p.box('underbody', black, [0, .33, -.727], [.506, .318, 1.477], .033);
    p.box('underbody', black, [0, .373, 1.204], [.928, .4, .673], .02);
    p.tube('underbody', dark, [-.661, .274, axle], [.661, .274, axle], .043);
    p.lathe('underbody', dark, [0, .274, axle], X, [[-.149, .033], [-.086, .101], [.086, .101], [.149, .033]], 12);
    // Five sides to the mouth. A deep folded lip over the radiator.
    const lip = (y: number) => .228 - .04 * y - .146 * max(0, .26 - y) / .26;
    const rows = [0, .25, .26, .31, .95, 1];
    p.skin('bumper_F', fittings, steps(8, -1, 1), rows, (x, y) => [x * lip(y), .214 + .272 * y, nose - .008], front, wire(.35));
    if (fine) for (const x of [-.143, -.098, -.051, .051, .098, .143])
      p.tube('bumper_F', dark, [x, .262, nose - .013], [x, .478, nose - .013], .003, 5);
    for (const s of sides) {
      rail(p, 'bumper_F', chrome, .011, rows.map(y => [s * lip(y), .214 + .272 * y, nose - .019]));
      const skin = (z: number, u: number): V => [s * width(z) * (.96 + .04 * u + .013 * sin(PI * u)), .157 + u * (edge(z) - .157), z];
      p.skin(body, paint, sections, [0, .042, .14, .82, .976, 1], skin, mul(X, s), side(s));
      p.skin('interior', 'interior', sections, 1, (z, u) => plus(skin(z, u), X, -s * .009), mul(X, -s), hide('side'), .72);
      rail(p, body, black, .012, sections.filter(z => z >= .034 && z <= .915).map(z => skin(z, 1)));
      rail(p, body, chrome, .009, sections.map(z => skin(z, .042)));
      if (p.lod < 2) {
        const lip = sections.filter(z => z >= -1.329 && z <= -.193).map(z => skin(z, 1));
        rail(p, body, black, .006, lip);
        if (fine) p.run(bonnet, chrome, .0035, lip.map(q => plus(q, Y, .005)), 5);
      }
      for (const f of sides) {
        const name = f < 0 ? 'caliper_F' + tag(s) : body, mid = f < 0 ? .61 : .6505;
        const arc = (u: number, v: number): V => {
          const a = f < 0 ? -.83 + 2.23 * u : -1.97 + 3.95 * u, r = .352 - .022 * v ** 6;
          return [s * (mid + .102 * v), .273 + r * cos(a), f * axle + r * sin(a)];
        };
        const t = steps(cut), across = [-1, -.92, -.7, 0, .7, .92, 1];
        p.skin(name, paint, t, across, arc, u => [0, arc(u, 0)[1] - .273, arc(u, 0)[2] - f * axle],
          (_, u, v) => [.5 + f * (.114 + .19 * u), .754 + s * (.221 + v * .016)]);
        for (const v of sides) {
          const rim = (u: number, h: number) => {
            const [x, y, z] = arc(u, v);
            return [x, .273 + (y - .273) * h, f * axle + (z - f * axle) * h] as V;
          };
          p.skin(name, f < 0 ? black : paint, t, [f < 0 ? .965 : .88, 1], rim, mul(X, v * s), side(s));
          if (f > 0 && v > 0) p.skin(body, black, t, 1, (u, a) => plus(rim(u, .886), X, -s * a * .265), u => [0, .273 - arc(u, 0)[1], axle - arc(u, 0)[2]]);
        }
        if (f > 0) {
          p.skin(body, paint, t, [-1, 1], (u, v) => plus(arc(u, -1), X, -s * (1 - v) * .03), Y, (_, u, v) => [.872 + .12 * u, .527 + .01 * v * s]);
          const at: V = [s * brake[0], brake[1], brake[2]];
          p.box(lamps, black, plus(at, Z, -.032), [.198, .122, .091], .022);
          for (const [dx, m] of [[.049, 'lamp_brake'], [-.049, 'lamp_tail']] as const)
            tailLight(p, plus(at, [s * dx, .009, .024]), .044, m);
          p.box(lamps, 'lamp_indicator', plus(at, [0, -.046, .016]), [.17, .017, .008]);
          if (fine) {
            rail(p, lamps, chrome, .006, [[s * .537, .486, 1.453], [s * .537, .486, 1.497],
              [s * .721, .486, 1.497], [s * .721, .486, 1.453]]);
            for (const dx of sides) p.tube(lamps, chrome, plus(at, [dx * .089, -.047, .009]), plus(at, [dx * .089, -.047, .018]), .005, 6, true);
          }
          continue;
        }
        const at: V = [s * head[0], head[1], head[2]];
        p.tube(name, black, [s * mid, .588, -1.218], plus(at, Z, .031), .021);
        headlamp(p, name, at, .081);
        if (fine) {
          p.lathe(name, chrome, at, front, [[-.027, .082], [-.023, .083], [-.017, .082]], 24);
          p.tube(name, chrome, plus(at, [s * .068, -.018, .043]), plus(at, [s * .087, -.018, .043]), .011, 6, true);
        }
        lamp(p, name, plus(at, [s * .058, -.073, .018]), .026, 'lamp_indicator');
        const flap = p.nodes.get('flap_F' + tag(s))!.translation;
        p.tube('guard', dark, plus(flap, X, s * .081), [.371 * s, flap[1], flap[2]], .011);
        p.tube('guard', dark, plus(flap, X, -s * .047), [.414 * s, .409, flap[2] + .082], .009);
        // Wishbones from four separate bosses and a coil carried between the upper pair.
        for (const a of [0, 1]) for (const b of sides) p.tube('underbody', dark, [s * .278, .184 + .194 * a, -axle + b * .182], [s * .575, .194 + .168 * a, -axle], .014);
        const foot: V = [s * .546, .203, -axle], top: V = [s * .321, .462, -axle];
        p.tube('underbody', chrome, foot, top, .024);
        if (p.lod < 2) {
          const axis: V = [-s * .225, .259, 0];
          const spring = steps(fine ? 74 : 37).map(t => {
            const a = 14 * PI * t;
            return plus(plus(foot, axis, .149 + .71 * t), [s * .028 * cos(a), .024 * cos(a), .037 * sin(a)]);
          });
          rail(p, 'underbody', 'caliper', .009, spring);
          for (const t of [.109, .864])
            p.tube('underbody', dark, plus(foot, axis, t), plus(foot, axis, t + .048), .047, 9, true);
        }
        rail(p, name, dark, .009, [[s * .539, .297, -axle], [s * .51, .57, -axle], arc(.36, -.94)]);
      }
      p.tube(body, dark, [.5 * s, .234, .839], [.575 * s, .427, .842], .014);
      p.tube('lamp_pod', black, [s * .185, .46, nose + .01], [s * .185, .54, nose], .019);
      const hoop = 'rollbar';
      rail(p, hoop, black, .026, [[.469 * s, .27, .88], [.443 * s, .993, .913], [.394 * s, 1.064, .914], [0, 1.064, .914]]);
      p.tube(hoop, black, [.427 * s, 1.018, .913], [.446 * s, .59, 1.482], .021);
      if (fine) {
        for (const z of [-1.228, -.293]) {
          const at = skin(z, .96);
          p.box(body, chrome, at, [.023, .083, .036], .005);
          p.box(body, black, plus(at, [s * .011, -.017, 0]), [.009, .059, .025], .003);
          p.tube(body, chrome, plus(at, [s * .014, .021, -.024]), plus(at, [s * .014, .021, .024]), .008, 6, true);
        }
        for (let i = 0; i < 8; i++) {
          const z = -.827 + i * .047;
          const fin = (a: number, v: number) => plus(cover(s * (.738 + .419 * a), z + .036 * v), Y, .004 + .018 * v * sin(a * PI));
          p.skin(bonnet, paint, 6, 1, fin, Y, plan);
          p.skin(bonnet, dark, 6, 1, (a, v) => plus(fin(a, 1), Y, -.022 * v), Z);
        }
      }
    }
    p.tube('rollbar', black, [-.442, 1.011, .914], [.431, .557, .914], .019);
    for (const y of [.214, .486]) p.tube('bumper_F', chrome, [-lip(y > .3 ? 1 : 0), y, nose - .019], [lip(y > .3 ? 1 : 0), y, nose - .019], .011);
    for (const y of [.255, .29, .325, .36, .395, .43, .465]) {
      const w = lip((y - .214) / .272) - .012;
      p.tube('bumper_F', dark, [-w, y, nose - .014], [w, y, nose - .014], .005);
    }
    nameplate(p, 'bumper_R', [0, .246, tail + .019], .268, .038);
    for (let i = -7; i <= 7; i++) p.box(body, black, [.044 * i, .491, tail + .005], [.021, .086, .017], p.lod ? 0 : .008);
    plate(p, body, [0, .381, nose - .031], .085, -1, true);
    plate(p, 'bumper_F', [0, .196, nose - .04], .333, -1);
    plate(p, 'bumper_R', [0, .335, tail + .012], .392);
    p.tube('bumper_R', chrome, [-.501, .203, tail], [.501, .203, tail], .023, 10, true);
    p.tube('lamp_pod', dark, [-.252, .477, nose - .033], [.252, .477, nose - .033], .014);
    // Three short headers, a long silencer and the curled lip of the side exit.
    for (const z of [-.612, -.527, -.442]) rail(p, 'underbody', chrome, .024, [[-.395, .392, z], [-.512, .358, z], [-.546, .225, -.227]]);
    p.lathe('underbody', chrome, [-.546, .225, -.276], Z, [[0, .021], [.065, .063], [.697, .063], [.725, .031], [.834, .031]], 14);
    if (p.lod < 2) {
      // The passenger's heat shield rests on two clamps, clear of the hot pipe.
      const shield = (a: number, z: number): V => [-.546 - .079 * cos(a), .225 + .079 * sin(a), z];
      const arc = steps(15, -.721, 1.5);
      p.skin('underbody', dark, arc, [-.16, .376], shield, a => [-cos(a), sin(a), 0]);
      for (const z of [-.144, .359])
        p.lathe('underbody', chrome, [-.546, .225, z], Z, [[-.012, .063], [-.01, .082], [.01, .082], [.012, .063]], 16);
      if (fine) for (const z of steps(11, -.094, .293)) p.skin('underbody', chrome, arc, [0, .012],
        (a, t) => plus(shield(a, z + t), [-cos(a), sin(a), 0], .002), a => [-cos(a), sin(a), 0]);
    }
    p.tube('underbody', chrome, [-.546, .225, .558], [-.571, .211, .699], .034);
    p.tube('underbody', black, [-.571, .211, .699], [-.572, .211, .702], .029, 12, true);
    p.skin(body, black, steps(16, -1, 1), 1, (u, t) => [u * .508, .58 + t * .163, .034 + u * u * .012], front);
    screen(p, [.507, .741, .034], [.47, 1.05, .157]);
  },
});
