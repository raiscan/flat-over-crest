/** A folded steel box with broad lockers either side, built for a day out by the sea. */
import { hide } from './cabin.ts';
import { type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { sides, body, lamps, dark, black, chrome, paint } from './touring.ts';
import { openCar, lamp, plan, end, side, screen, plate, rail, front, spare } from './open.ts';
import { headlamp, tailLight, nameplate, openTrim, wire, fittings } from './sport.ts';

const { sin, cos, PI } = Math, axle = 1.0175, nose = -1.512, tail = 1.581;
const head: V = [.566, .726, nose - .042], brake: V = [.578, .558, tail + .036];
await openCar({
  cabin: {
    colours: {
      pad: '#254649', fascia: '#e79c21', edge: '#fff2c7', roof: '#ddd1a6', seat: '#25767a', side: '#124653',
      rim: '#fff1ca', glove: '#108292', stitch: '#fff6d7', suit: '#ebe1c4', belt: '#ffc12e',
    },
    wheel: { radius: .18, grip: .013, spokes: [-18, 198], hub: .047, metal: true, depth: -.215 },
    clocks: { revs: [.335, .867, -.397, .036], speed: [.017, .843, -.443, .061], ink: '#173444', ground: '#ffedbe',
      needle: '#be311e', trip: 'drums' },
    mirror: [.071, 1.297, -.426], roof: [.058, 1.355, -.434], width: .186,
    board(c) {
      // An empty steel tray the full width of the tub. Only the speedometer breaks the fold.
      c.pad([.017, .769, -.533], [1.193, .135, .117], 'fascia', .009);
      c.clock('speed', 'edge');
      c.clock('rpm', 'pad');
    },
    details(c) {
      c.pad([.017, .834, -.473], [1.198, .022, .042], 'edge', .011);
      c.pad([.017, .711, -.424], [1.193, .022, .128], 'fascia', .008);
      c.pad([.017, .725, -.365], [1.201, .036, .014], 'edge', .006);
      // The navigator can reach the reset. The little rev counter clips to the column.
      c.pad([.335, .797, -.452], [.089, .13, .046], 'pad', .011, true);
      c.trip([-.118, .792, -.449], .116, 'pad');
      c.knob([.127, .786, -.466], .017, 'pad');
      c.knob([.17, .786, -.466], .012, 2);
      // Scallops on the rim of a cocktail parasol, anchored to the tray.
      const { p } = c, foot: V = [-.131, .837, -.505], cap = 'wobble_parasol', panel = 'interior';
      p.lathe(panel, panel, foot, Y, [[-.01, .024], [.003, .024], [.007, .004]], 16, hide('pad'));
      p.node(cap, foot);
      p.lathe(cap, panel, foot, Y, [[0, .003], [.079, .003], [.079, .0001]], 9, hide(2));
      for (let i = 0; i < 10; i++) {
        const arc = (u: number, v: number): V => {
          const a = (u + i) * PI / 5, r = .065 * v;
          return plus(foot, [r * cos(a), .074 - .012 * v - (.022 + .008 * sin(PI * u)) * v ** 3, r * sin(a)]);
        };
        p.skin(cap, panel, 4, [.01, .53, .81, 1], arc, Y, hide(i % 2 ? 'seat' : 2));
      }
    },
  },
  id: 'brolly', tracks: [1.265, 1.215], spokes: 5, scale: .975, head, brake,
  pods: [[.217, .371, -1.621]], plate: 'D162  UMB', legend: 'ONE   LITRE',
  hull: [[nose, .655, .227, .619, .576, .771], [-1.321, .711, .17, .671, .395, .79],
    [-axle, .72, .008, .641, .395, .787], [-.687, .718, .188, .677, .467, .819],
    [-.404, .713, .169, .612, .599, .863], [-.285, .712, .165, .504, .558, 1.347],
    [-.163, .71, .168, .47, .498, .685], [.214, .706, .167, .47, .415, 1.084],
    [.479, .711, .169, .471, .46, 1.265], [.78, .711, .151, .716, .584, 1.415],
    [.872, .711, .11, .704, .568, .879], [axle, .716, .003, .704, .6, .811],
    [1.314, .711, .179, .695, .61, .914], [tail, .691, .225, .693, .31, .763]],
  build(p) {
    openTrim(p, this);
    const fine = !p.lod, cut = p.count(16, 10, 6), rear = 'bootlid', frame = 'rollbar';
    p.box('underbody', 'underbody', [0, .237, .032], [.879, .116, 3.025], .029);
    p.box('interior', 'interior', [0, .275, .115], [1.23, .042, 1.429], 0, hide('pad'));
    p.box('underbody', black, [0, .469, -.913], [.823, .472, 1.115], .033);
    p.box('guard', dark, [0, .17, -1.017], [.739, .026, .889]);
    p.box(body, paint, [0, .508, -.457], [1.337, .619, .107], .019, plan);
    p.box(body, paint, [0, .557, 1.137], [.864, .326, .814], .013, plan);
    // The top rail spans both rear wings. Below it, stop at the wheel tubs.
    p.box(body, paint, [0, .507, .772], [.858, .417, .091], .017, plan);
    p.box(body, paint, [0, .727, .772], [1.28, .045, .091], .013, plan);
    p.box(rear, paint, [0, .471, tail - .049], [1.38, .479, .094], .024, end(1));
    p.box(body, paint, [0, .469, nose + .039], [1.373, .465, .081], .022, end(-1));
    // A pointed top and a rolled foot on each of the eleven punched openings.
    for (let i = -5; i <= 5; i++) {
      const edge = (a: number, t: number): V => {
        const u = .5 + .5 * sin(a);
        return [.069 * i + (.029 - .019 * u) * cos(a) * t, .489 + (.309 - .003 * i * i) * (u - .5) * t, nose - .006 - .005 * t];
      };
      const span = steps(cut, 0, PI * 2);
      p.skin(body, fittings, span, [.006, 1], edge, front, wire(.489));
      if (fine) p.skin(body, dark, span, [1, 1.088], (a, t) => plus(edge(a, t), Z, -.004 * (1.088 - t) / .088), front);
    }
    const bonnet = (u: number, z: number): V => [u * (.445 + (z - nose) * .086), .763 + (z - nose) * .084 - .067 * u ** 8, z];
    const bend = steps(cut, -1, 1);
    p.skin('bonnet', paint, bend, [nose, -1.481, -.584, -.412], bonnet, Y, plan);
    p.skin('bonnet', paint, bend, 1, (u, t) => plus(bonnet(u, nose), Y, -.098 * t), front, end(-1));
    p.box('interior', 'interior', [0, .817, -.391], [1.253, .102, .116], .015, hide('pad'));
    screen(p, [.631, .862, -.397], [.609, 1.365, -.292], 0);
    for (const s of sides) {
      const outer = mul(X, s), draw = side(s);
      p.skin('bonnet', paint, [nose, -.643, -.412], 1, (z, u) => {
        const [x, y] = bonnet(s, z);
        return [x, u ? .67 + .041 * (z - nose) : y, z];
      }, outer, draw);
      rail(p, body, black, .006, [bonnet(s, nose), bonnet(s, -.412)]);
      // Separate arch lips on a single straight pressing. The middle box doubles as a step.
      for (const f of sides) {
        const low = f < 0 ? nose : .613, high = f < 0 ? -.505 : tail - .024, z = f * axle;
        const span = [low, ...steps(cut, -PI / 2, PI / 2).map(a => z + .356 * sin(a)), high];
        const well = (a: number) => .217 + Math.sqrt(Math.max(0, .356 ** 2 - (a - z) ** 2)) * 1.106;
        const height = (a: number) => f < 0 ? .678 + .041 * (a - nose) : .71;
        const wing = (a: number, t: number): V => [s * (.72 - .022 * t ** 13), well(a) + t * (height(a) - well(a)), a];
        p.skin(body, paint, span, [0, .081, .84, .96, 1], wing, outer, draw);
        p.skin(body, paint, span, [0, .1, 1], (a, t) => plus(wing(a, 1), outer, -.302 * t), Y, plan);
        p.skin(body, black, span, 1, (a, t) => plus(wing(a, 0), outer, -.298 * t), a => [0, -.22, z - a]);
        p.skin(body, black, span, 1, (a, t) => [s * .442, .223 + t * (height(a) - .223), a], outer);
        if (fine) rail(p, body, dark, .007, span.map(a => wing(a, 0)));
        const stop = f < 0 ? high : low;
        p.box(body, paint, [s * .576, .47, stop], [.267, .49, .041], .006, draw);
        p.tube('underbody', dark, [s * .298, .257, z], [s * .625, .252, z], .042);
      }
      p.box(body, paint, [s * .619, .326, .057], [.195, .298, 1.121], .014, draw);
      p.box(body, paint, [s * .618, .486, .057], [.204, .029, 1.14], .009, plan);
      if (p.lod < 2) {
        // Non-slip rubber feet on the locker lids and a pair of sprung hinges.
        for (const x of [.563, .611, .659]) p.box(body, black, [s * x, .502, .057], [.021, .007, 1.014], .003);
        for (const z of [-.376, .492]) {
          p.box(body, chrome, [s * .711, .221, z], [.024, .048, .098], .005);
          p.tube(body, dark, [s * .727, .217, z - .063], [s * .727, .217, z + .063], .011, 7, true);
        }
        for (const dz of [-.089, .089]) {
          const foot: V = [s * .593, .71, 1.279 + dz];
          p.box(body, chrome, foot, [.048, .015, .063], .005);
          p.tube(body, dark, foot, plus(foot, Y, .035), .013, 7);
        }
      }
      rail(p, body, chrome, .017, [[s * .702, .238, -.507], [s * .733, .178, -.435], [s * .733, .178, .535], [s * .702, .238, .61]]);
      if (fine) for (const z of [-.417, -.181, .243, .532]) {
        p.box(body, chrome, [s * .716, .461, z], [.017, .049, .062], .004);
        p.box(body, dark, [s * .729, .449, z], [.009, .052, .028], .004);
        p.tube(body, chrome, [s * .727, .47, z - .027], [s * .727, .47, z + .027], .006, 6, true);
        p.box(body, black, [s * .716, .343, z], [.005, .232, .005]);
      }
      const h: V = [s * head[0], head[1], head[2]], b: V = [s * brake[0], brake[1], brake[2]];
      p.box(body, paint, plus(h, Z, .133), [.227, .216, .23], .039, draw);
      headlamp(p, lamps, plus(h, Z, -.011), .096);
      if (fine) {
        p.lathe(lamps, chrome, h, front, [[-.013, .104], [.009, .104], [.011, .094]], 28);
        for (const y of [-.075, .075]) p.tube(lamps, chrome, plus(h, [s * .084, y, .028]), plus(h, [s * .084, y, .014]), .007, 6, true);
      }
      lamp(p, lamps, plus(h, Y, -.164), .04, 'lamp_indicator');
      p.box(lamps, black, plus(b, [0, -.062, -.034]), [.139, .29, .048], .021);
      for (const [i, m] of ['lamp_indicator', 'lamp_brake', 'lamp_tail'].entries()) tailLight(p, plus(b, Y, .033 - .094 * i), .043, m);
      if (fine) for (const x of [-.058, .058])
        p.tube(lamps, chrome, plus(b, [x, -.18, -.007]), plus(b, [x, .06, -.007]), .006, 6, true);
      p.tube('lamp_pod', black, [s * .217, .251, -1.573], [s * .217, .388, -1.569], .02);
      rail(p, frame, dark, .027, [[s * .621, .467, .619], [s * .6, 1.347, .756], [s * .531, 1.417, .756], [0, 1.431, .756]]);
      p.tube(frame, dark, [s * .603, 1.315, .757], [s * .612, .71, 1.396], .021);
      p.tube(frame, chrome, [s * .607, .701, .614], [s * .609, .754, 1.525], .015);
      p.tube(rear, black, [s * .268, .736, .972], [s * .268, .736, 1.525], .013);
      p.tube(rear, chrome, [s * .256, .733, 1.53], [s * .381, .733, 1.53], .024, 10, true);
      if (fine) {
        p.box(body, black, [s * .463, .691, -.927], [.049, .147, .035], .006);
        p.box(body, chrome, [s * .47, .703, -.927], [.048, .062, .039], .009);
        p.box(rear, chrome, [s * .39, .613, tail], [.043, .083, .028], .006);
      }
    }
    plate(p, 'bonnet', [0, .703, nose - .013], .073, -1, true);
    plate(p, 'bumper_F', [0, .252, -1.614], .358, -1);
    plate(p, rear, [0, .511, tail + .011], .414);
    nameplate(p, rear, [0, .364, tail + .012], .294, .044);
    for (const f of sides) {
      const name = f < 0 ? 'bumper_F' : 'bumper_R', z = f < 0 ? -1.587 : 1.611;
      rail(p, name, chrome, .029, [[-.704, .252, z - f * .147], [-.647, .252, z], [.647, .252, z], [.704, .252, z - f * .147]]);
      for (const s of sides) p.tube(name, dark, [s * .386, .242, z], [s * .386, .24, z - f * .185], .024);
    }
    // The canvas is folded up with its bows. Leave the luggage rack free to lift.
    for (let i = 0; i < 3; i++) {
      const y = .748 + i * .042, z = .849 + i * .018;
      p.box(body, 'interior', [0, y, z], [1.166 - i * .048, .058, .164], .023, hide('roof'));
      if (fine) for (const t of sides) p.box(body, 'interior', [0, y + .005, z + t * .082], [1.113 - i * .048, .005, .006], 0, hide('side'));
      for (const s of sides) p.box(body, 'interior', [s * .337, y + .008, z], [.043, .058, .173], .013, hide('pad'));
    }
    spare(p, rear, [0, .821, 1.272], Y, .253, .0725);
    if (p.lod < 2) {
      // Two straps loop over the tyre to the rack. The clasps face the rear.
      for (const s of sides) {
        const path: V[] = [[s * .27, .741, 1.275], [s * .23, .857, 1.275], [s * .192, .898, 1.275], [0, .901, 1.275]];
        p.skin(rear, 'interior', [-1, 1], [0, 1, 2, 3], (u, i) => plus(path[i], Z, .019 * u), Y, hide('seat'));
        p.box(body, chrome, [s * .337, .835, .978], [.059, .042, .012], .005);
        p.box(body, 'interior', [s * .337, .835, .985], [.042, .024, .007], 0, hide('pad'));
      }
      p.lathe(rear, chrome, [0, .9, 1.275], Y, [[0, .056], [.008, .055], [.012, .019], [.022, .019], [.022, .001]], 12);
      p.tube(rear, dark, [-.047, .926, 1.275], [.047, .926, 1.275], .007, 8, true);
    }
    p.tube(rear, chrome, [-.295, .741, 1.274], [.295, .741, 1.274], .018);
    p.tube('underbody', chrome, [-.321, .186, -.72], [-.323, .178, 1.564], .024);
    p.tube('underbody', black, [-.323, .178, 1.564], [-.323, .178, 1.568], .019, 10, true);
  },
});
