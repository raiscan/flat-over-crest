/** One curved screen and a roof narrow enough to reach across. The passenger sits directly behind the driver. */
import { hide } from './cabin.ts';
import { type V, X, Y, Z, mul, plus, sub, steps } from './press.ts';
import { sides, body, lamps, dark, black, chrome, paint, tag } from './touring.ts';
import { openCar, sleeve, lamp, plan, side, screen, plate, rail, front } from './open.ts';
import { headlamp, nameplate, openTrim } from './sport.ts';

const { sin, cos, PI, sqrt } = Math, axle = .843;
const head: V = [.188, .694, -1.118], brake: V = [.059, 1.189, 1.089];
await openCar({
  cabin: {
    colours: {
      pad: '#202939', fascia: '#3baba8', edge: '#fff18e', roof: '#53657a', seat: '#263364', side: '#358b97',
      rim: '#18314b', glove: '#ffeb94', stitch: '#ffef88', suit: '#28315e', belt: '#65e6dc',
    },
    wheel: { radius: .154, grip: .017, spokes: [6, 174, 270], hub: .056, flat: .83, depth: -.215 },
    clocks: { revs: [.249, .835, -.439, .037], speed: [.421, .835, -.439, .037], ink: '#7efbd2', ground: '#061422',
      needle: '#ffed8d', ring: false, trip: 'bars' },
    mirror: [.153, 1.263, -.257], roof: [.16, 1.387, -.229], width: .145,
    board(c) {
      // A phone in landscape on a short stem, with an open tray either side.
      c.pad([.335, .771, -.555], [.687, .091, .137], 'pad', .023);
      c.pad([.335, .84, -.475], [.302, .126, .058], 'fascia', .026, true);
      c.clock('rpm', null); c.clock('speed', null);
    },
    details(c) {
      c.pad([.335, .758, -.495], [.107, .085, .061], 'side', .012);
      c.pad([.335, .84, -.449], [.287, .111, .011], 0, .019, true);
      c.trip([.335, .85, -.445], .09, 0, false);
      for (const s of sides) {
        const x = .335 + .248 * s;
        c.pad([x, .817, -.531], [.16, .018, .116], 'seat', .008);
        c.pad([x, .821, -.468], [.161, .036, .017], 'fascia', .008);
        for (let i = -2; i < 3; i++) c.pad([x + .024 * i, .827, -.533], [.005, .004, .08], 'side');
        c.knob([.335 + .03 * s, .8, -.426], .012, s < 0 ? 7 : 'edge');
      }
      // One small wellington, a step above the tray.
      const sole: V = [.052, .837, -.497], boot = 'wobble_boot', { p } = c;
      c.pad(plus(sole, Y, -.005), [.098, .014, .077], 'edge', .006);
      p.node(boot, sole);
      p.box(boot, 'interior', sole, [.074, .009, .031], .004, hide(0));
      p.box(boot, 'interior', plus(sole, Y, .012), [.071, .023, .032], .011, hide(3));
      const ankle = plus(sole, X, -.018);
      p.lathe(boot, 'interior', ankle, Y, [[.012, .018], [.038, .016], [.068, .02]], 16, hide(3));
      p.lathe(boot, 'interior', ankle, Y, [[.063, .021], [.071, .021], [.071, .017]], 16, hide('edge'));
      p.lathe(boot, 'interior', ankle, Y, [[.069, .019], [.069, .0001]], 16, hide(0));
    },
  },
  id: 'halfstep', tracks: [1.094, 1.08], spokes: 0, scale: .9, passenger: [0, 1.09, .483],
  head, brake, pods: [[.213, .452, -1.127]], plate: 'MP14  BYE', legend: '6.1   kWh',
  hull: [[-1.141, .213, .222, .416, .147, .558], [-1.052, .589, .123, .463, .226, .724],
    [-axle, .617, .004, .591, .334, .921], [-.576, .602, .16, .584, .351, 1.271],
    [-.383, .401, .147, .67, .332, 1.394], [-.151, .425, .146, .637, .326, 1.448],
    [.238, .424, .146, .632, .335, 1.454], [.56, .583, .136, .674, .32, 1.427],
    [axle, .614, .004, .571, .273, 1.369], [1.019, .582, .108, .56, .199, 1.293],
    [1.165, .272, .207, .66, .191, .803]],
  build(p) {
    openTrim(p, this);
    const fine = !p.lod, arc = p.count(24, 14, 8);
    // Station, half width, bottom, top of the tub, half width of the crown.
    const sections = [
      [-1.13, .124, .321, .491, .081], [-1.105, .239, .254, .606, .156],
      [-1.044, .317, .207, .742, .219], [-.94, .359, .182, .822, .293],
      [-.757, .377, .171, .907, .338], [-.639, .386, .157, .868, .35],
      [-.528, .397, .15, .749, .371], [-.331, .418, .148, .664, .392],
      [-.109, .426, .148, .628, .401], [.157, .426, .148, .634, .402],
      [.342, .416, .148, .696, .395], [.547, .397, .152, .821, .368],
      [.681, .384, .158, .89, .351], [.844, .365, .181, .935, .328],
      [1.004, .342, .202, .91, .292], [1.111, .285, .244, .799, .232],
      [1.163, .175, .314, .694, .158],
    ];
    const stations = sections.map((_, i) => i), last = sections.length - 1;
    const flank = (s: number, i: number, v: number): V => {
      const [z, w, base, h, rim] = sections[i];
      return [s * (w - w * .313 * (1 - v) ** 6 - (w - rim) * v ** 6), base + v * (h - base), z];
    };
    const across = steps(p.count(12, 8, 6), -1, 1);
    p.skin('underbody', black, [-1, 1], stations, (x, i) => flank(x, i, 0), mul(Y, -1));
    p.box('underbody', dark, [0, .213, -.009], [.52, .118, 1.691], .021);
    p.box('guard', dark, [0, .16, -.658], [.491, .033, .592], .009);
    for (const f of sides) {
      const i = f < 0 ? 0 : last, name = f < 0 ? 'bonnet' : 'bootlid';
      const outline = (u: number, k: number): V => plus(flank(u, k, 1), Y, .041 * (1 - u * u));
      p.skin(name, paint, across, f < 0 ? [0, 1, 2, 3, 4] : [13, 14, 15, 16], outline, Y, plan);
      p.skin(name, paint, across, [0, .33, .77, 1], (u, t) => plus(flank(u, i, t), Y, .041 * t * (1 - u * u)), mul(Z, f), (_, u, v) => [.1 + u * .047, .046 + v * .025]);
      p.tube('underbody', dark, [-.539, .248, f * axle], [.539, .248, f * axle], .061);
    }
    const bow = (u: number, t: number): V => {
      const z = -.416 + t * 1.484 + u * u * (.112 - .214 * t);
      return [u * (.331 + .022 * sin(PI * t) - .039 * t ** 3), 1.453 - (.012 + .044 * sin(PI * t)) * u ** 4 - .095 * (2 * t - .8) ** 4, z];
    };
    const rows = steps(p.count(18, 12, 7));
    p.skin(body, paint, across, rows, bow, Y, plan);
    p.skin('interior', 'interior', across, rows, (u, v) => plus(bow(u, v), Y, -.034), mul(Y, -1), hide('roof'));
    screen(p, [.337, .921, -.762], [.331, 1.412, -.416], .112);
    p.box('interior', 'interior', [0, .831, -.717], [.673, .18, .158], .044, hide('pad'));
    // The rib over the single rear lamp returns down both sides of the seat.
    const under = ([x, y, z]: V): V => {
      // The roof narrows towards the back. A few rounds find the place on it above this point.
      let u = 0, t = 0;
      for (let round = 0; round < 5; round++) {
        u = x / (.331 + .022 * sin(PI * t) - .039 * t ** 3);
        t = Math.min(1, Math.max(0, (z + .416 - .112 * u * u) / (1.484 - .214 * u * u)));
      }
      return [x, Math.min(y, bow(u, t)[1] - .016), z];
    };
    const hood = (a: number, v: number): V => under([.296 * cos(a), .817 + v * (.494 + .072 * sin(a)), .845 + .281 * sin(a) - .104 * v]);
    p.skin('bootlid', black, steps(arc, 0, PI), 4, hood, (a, v) => [cos(a), .2 * v, sin(a)]);
    p.skin('bootlid', dark, across, [0, 1], (u, t) => {
      const [x, y, z] = bow(u, 1);
      return [x, y - .141 * t, z - t * .092];
    }, Z);
    const ring = steps(arc, 0, 2 * PI).map((a): V => [.209 * cos(a), 1.176 + .118 * sin(a), 1.087 - .026 * sin(a)]);
    rail(p, 'bootlid', dark, .027, ring);
    p.box(lamps, black, [0, 1.189, 1.049], [.341, .13, .066], .037);
    p.box(lamps, 'lamp_brake', [0, 1.193, 1.089], [.298, .048, .022], .013);
    p.box(lamps, 'lamp_tail', [0, 1.153, 1.089], [.236, .013, .023], .005);
    if (p.lod < 2) {
      // Six modules in one high-mounted lamp. The side cheeks follow the oval frame.
      const oval = steps(arc, 0, PI * 2);
      p.skin(lamps, dark, oval, [.68, 1], (a, r) => [.209 * r * cos(a), 1.176 + .118 * r * sin(a),
        1.087 - .026 * sin(a) - (1 - r) * .068], Z);
      p.box(lamps, 'lamp_glass', [0, 1.184, 1.106], [.318, .096, .009], .004);
      for (const x of steps(6, -.144, .144)) p.box(lamps, dark, [x, 1.193, 1.101], [.007, .047, .004]);
    }
    for (const s of sides) {
      const outer = mul(X, s), draw = side(s);
      const skin = (i: number, t: number) => flank(s, i, t);
      p.skin(body, paint, stations, [.095, .161, .28, .51, .714, .863, .958, 1], skin, outer, draw);
      p.skin(body, black, stations, [0, .029, .095], skin, outer);
      if (p.lod < 2) {
        // The two removable fairings meet the sill at the feet of the roll hoops.
        for (const i of [4, 13]) rail(p, body, black, .0045,
          [.095, .161, .28, .51, .714, .863, .958, 1].map(t => skin(i, t)));
        for (const run of [stations.slice(0, 5), stations.slice(13)])
          rail(p, body, dark, .005, run.map(i => skin(i, 1)));
      }
      p.skin('interior', 'interior', stations, [0, .92, 1], (i, t) => plus(skin(i, t), outer, -.019), mul(outer, -1), hide('side'));
      rail(p, body, dark, .019, stations.slice(4, 14).map(i => skin(i, 1)));
      rail(p, body, black, .023, rows.map(t => plus(bow(s, t), Y, -.016)));
      const knee: V = [s * .334, 1.117, -.524];
      rail(p, body, black, .034, [skin(4, 1), knee, bow(s, 0)]);
      sleeve(p, body, skin(4, 1), knee, .034);
      sleeve(p, body, knee, bow(s, 0), .034);
      rail(p, body, dark, .047, [skin(12, 1), [s * .349, 1.093, .731], bow(s, .877)]);
      p.skin(body, black, [0, .5, 1], [0, 1], (t, v) => under([s * (.349 - .053 * t - .026 * v), .853 + v * .484, .708 + .225 * t + .035 * v]), outer);
      if (p.lod < 2) {
        for (const h of [.921, .995, 1.069, 1.143]) {
          const line = (t: number, v: number): V => [s * (.366 - .042 * t - .056 * (h - .853) + .012 * v),
            h + .03 * t - .031 * v, .73 + .158 * t + .076 * (h - .853)];
          p.skin(body, dark, 3, 1, line, [s, .4, .29]);
        }
        rail(p, body, chrome, .005, rows.map(t => plus(bow(s, t), [s * .021, -.016, 0])));
      }
      p.tube(body, black, [s * .211, .675, -1.057], [s * .211, .554, -1.082], .039);
      p.tube('bootlid', dark, [s * .145, 1.09, 1.087], [s * .145, .884, 1.019], .021);
      const h: V = [s * head[0], head[1], head[2]];
      headlamp(p, lamps, h, .083, true);
      if (fine) {
        p.lathe(lamps, dark, h, front, [[-.037, .084], [-.024, .087], [-.019, .083]], 22);
        p.lathe(lamps, 'interior', h, front, [[-.015, .084], [-.008, .084]], 22, hide('fascia'));
      }
      lamp(p, lamps, plus(h, [s * .036, -.11, -.016]), .031, 'lamp_indicator');
      lamp(p, lamps, [s * .195, .824, 1.107], .034, 'lamp_indicator', 1);
      p.tube('lamp_pod', black, [s * .213, .403, -1.056], [s * .213, .458, -1.085], .017);
      for (const f of sides) {
        const x = f < 0 ? .547 : .54, name = 'caliper_' + (f < 0 ? 'F' : 'R') + tag(s);
        const hub: V = [s * x, .265, f * axle];
        // The little motor has a pressed aero cover with swept cooling slots.
        if (p.lod < 2) {
          const wheel = 'wheel_' + name.slice(-2);
          p.lathe(wheel, dark, hub, outer, [[.053, .044], [.059, .039], [.057, .026]], arc);
          for (const a of steps(9, 0, PI * 2).slice(1)) {
            const slot = (t: number, u: number) => {
              const r = .063 + .069 * t, b = a + .35 * t + .13 * u * (.29 + .71 * sin(t * PI));
              return plus(hub, [s * (.056 + .006 * t), r * cos(b), r * sin(b)]);
            };
            p.skin(wheel, black, 6, [-1, 1], slot, outer);
            p.skin(wheel, chrome, 6, [-1, -.455], (t, u) => plus(slot(t, u), outer, .011 + .009 * u), outer);
          }
        }
        const wing = (u: number, t: number): V => {
          const a = -.983 + 2.414 * u;
          return plus(hub, [s * t * .091, .342 * sqrt(cos(a)) - .019 * t ** 6, .328 * sin(a)]);
        };
        const up = (u: number) => sub(wing(u, 0), hub);
        p.skin(name, paint, arc, [-1, -.85, 0, .85, 1], wing, up,
          (_, u, v) => [.5 + f * (.087 + .197 * u), .754 + s * (.218 + .018 * v)]);
        for (const k of sides) p.skin(name, black, arc, 1, (u, v) => plus(wing(u, k), up(u), -.099 * v), mul(X, k * s));
        rail(p, name, dark, .016, [plus(hub, outer, -.102), plus(hub, [-.114 * s, .266, .061]), wing(.51, -.967)]);
        for (const k of sides) p.tube('underbody', chrome, plus(hub, [-.073 * s, .046, 0]), plus(hub, [-.24 * s, .138, .174 * k]), .017);
        const flap = p.nodes.get('flap_' + (f < 0 ? 'F' : 'R') + tag(s))!.translation;
        const root = plus(flap, outer, -.207);
        p.tube('guard', dark, plus(flap, outer, .071), root, .017);
        p.tube('guard', dark, root, plus(hub, [-.298 * s, .017, .115]), .017);
      }
    }
    p.box('bumper_F', black, [0, .305, -1.095], [.47, .161, .071], .035);
    p.box('bumper_R', black, [0, .359, 1.131], [.504, .162, .063], .032);
    plate(p, 'bumper_F', [0, .32, -1.141], .35, -1);
    plate(p, 'bumper_R', [0, .366, 1.173], .345);
    // The badge is the flap handle. A rubber lip seals the charging socket.
    const port: V = [0, .573, -1.123];
    p.lathe(body, black, port, front, [[-.075, .082], [.009, .093], [.016, .088], [.016, .001]], arc);
    p.lathe(body, chrome, port, front, [[.011, .093], [.018, .089], [.018, .082]], arc);
    if (fine) p.tube(body, dark, [-.036, .655, -1.144], [.036, .655, -1.144], .01, 8, true);
    plate(p, body, [0, .573, -1.142], .097, -1, true);
    plate(p, 'bootlid', [0, .69, 1.182], .079, 1, true);
    nameplate(p, 'bootlid', [0, .577, 1.179], .253, .041);
  },
});
