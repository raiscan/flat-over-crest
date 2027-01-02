/** Two small cars with roll-down windows. Stations run from the nose to the tail, with a separate chart at either end. */
import { mkdirSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { Press, type V, type UV, X, Y, Z, plus, mul, mix, steps } from './press.ts';
import { sides, tag, body, lamps, black, chrome, dark, paint } from './touring.ts';
import { front, lamp, plate, rail } from './open.ts';
import { crewMaterials } from './crew.ts';

const { sin, cos, PI, abs } = Math;
const side = (s: number): UV => ([, y, z]) => [.5 - s * z * .157, (s > 0 ? .263 : .524) - y * .166];
const plan: UV = ([x, , z]) => [.5 + z * .207, .853 - x * .18];
const end = (s: number): UV => ([x, y]) => [s < 0 ? .2 - x * .17 : .7 + x * .17, .704 - y * .114];
export const hide: UV = ([x, y, z]) => [.45 + x * .35 + z * .11, .045 + y * .195];
type Id = 'runnerbean' | 'royal';
interface Drawing {
  id: Id; head: V; brake: V; number: string; legend: string;
  /** End faces, foot of windscreen, gutter, rear window, B pillar, roof, shoulder, half-width of roof. */
  nose: number; tail: number; foot: number; brow: number; peak: number; back: number; jamb: number; top: number; belt: number; crown: number;
  finish(p: Press): void;
}

function wheels(p: Press, id: Id) {
  const { track, radius: r, tyre: w, wheelbase } = CAR_SPEC[id], axle = wheelbase / 2;
  const n = p.count(id === 'royal' ? 36 : 32, id === 'royal' ? 20 : 14, id === 'royal' ? 10 : 8), far = p.lod === 2, fine = !p.lod, van = id === 'royal';
  const pan = 'underbody';
  p.box(pan, pan, [0, van ? .287 : .24, van ? .502 : 0], [.998, van ? .139 : .186, van ? 2.12 : 2.75]);
  p.box(pan, pan, [0, .287, 0], [1.356, .176, 1.156]);
  for (const f of sides) {
    const single = van && f < 0, z = f * axle;
    if (!single) p.tube(pan, dark, [-track / 2, r, z], [track / 2, r, z], .044);
    if (van && f > 0) {
      p.lathe(pan, dark, [0, r, z], X, [[-.153, .04], [-.072, .122], [.072, .122], [.153, .04]], n);
      p.tube(pan, dark, [0, .172, -.411], [0, .221, z], .036);
    }
    for (const s of sides) {
      const a: V = [single ? 0 : s * track / 2, r, z], axis = mul(X, s);
      const name = 'wheel_' + (f < 0 ? 'F' : 'R') + tag(s);
      p.node(name, a);
      // The two hubs at the nose of the van are opposite faces of one wheel.
      if (!single || s < 0) {
        const tyre = far ? [[-1, .54], [-1, .86], [-.67, 1], [.67, 1], [1, .86], [1, .54]] : !fine && !van ? [[-.89, .54], [-1, .8], [-.8, .97], [0, 1], [.8, .97], [1, .8], [.89, .54]] :
          [[-.89, .54], [-1, .68], [-1, .82], [-.89, .93], [-.67, .977], [0, fine ? .978 : 1], [.67, .977], [.89, .93], [1, .82], [1, .68], [.89, .54]];
        p.lathe(name, 'tyre', a, axis, tyre.map(([x, y]) => [x * w, y * r]), n, (_, u, v) => [1 - u, v / (tyre.length - 1)]);
        if (fine) for (const t of steps(van ? 32 : 24, 0, PI * 2).slice(1)) for (const k of sides) {
          const u = t + k * .021, ray: V = [0, cos(u), sin(u)];
          p.box(name, 'tyre', plus(plus(a, X, k * w * .37), ray, r * .983), [.696 * w, .009, (van ? .154 : .205) * r], 0, () => [.5, .5], [X, ray, [0, -sin(u), cos(u)]]);
        }
        if (!single) p.lathe(name, dark, a, axis, [[-w, .54 * r], [-w, .001]], n);
      }
      const rim = (m: string, profile: number[][]) => p.lathe(name, m, a, axis, profile.map(([x, y]) => [x * w, y * r]), n);
      if (far) rim('rim', [[.92, .57], [.88, .001]]);
      else if (!fine && !van) {
        rim('rim', [[-.95, .56], [.98, .56], [1, .49], [.8, .4], [.9, .2]]);
        rim(chrome, [[.86, .24], [1.12, .206], [1.23, .001]]);
      }
      else {
        rim('rim', [[-.95, .56], [.98, .56], [1, .53], [.91, .495], [.58, .47], [fine ? .47 : .54, fine ? .47 : .39]]);
        rim(dark, [[.32, .49], [.32, .01]]);
        rim('rim', [[.57, .394], [.88, .336], [.9, .2]]);
        rim(chrome, [[.86, .24], [1.08, .219], [1.19, .168], [1.23, .001]]);
        // A pressed steel spider with real ventilation holes. Turn the cut edges back towards the drum.
        const vents = van ? 7 : 10;
        for (const t of steps(vents, 0, PI * 2).slice(1)) {
          if (fine) {
            const spoke = (u: number, v: number, depth = 0): V => {
              const angle = t + u * (PI / vents - .136 * Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 4)));
              const h = r * (.385 + v * .096), x = w * (.58 + .075 * (1 - u * u) - depth);
              return plus(a, [x * s, h * cos(angle), h * sin(angle)]);
            };
            const span = [0, .17, .5, .83, 1];
            p.skin(name, 'rim', [-1, -.71, 0, .71, 1], span, spoke, axis);
            for (const k of sides) p.skin(name, 'rim', [0, .16], span, (x, v) => spoke(k, v, x), [0, -k * sin(t), k * cos(t)]);
          } else {
            const radial: V = [0, cos(t), sin(t)];
            p.box(name, 'rim', plus(plus(a, axis, .61 * w), radial, .431 * r), [.014, .139 * r, .173 * r], 0, undefined, [X, radial, [0, -sin(t), cos(t)]]);
          }
        }
        if (fine) {
          // A rolled bead, a spun cap and four recessed wheel nuts.
          rim(chrome, [[.98, .57], [1.029, .562], [1.029, .548], [.983, .536]]);
          rim(black, [[1.182, .154], [1.217, .137], [1.226, .08]]);
          rim(van ? 'brass' : 'scarlet', [[1.218, .092], [1.257, .077], [1.27, .001]]);
          for (const t of steps(4, .35, 2 * PI + .35).slice(1)) {
            const at = plus(a, [0, .298 * r * cos(t), .298 * r * sin(t)]);
            p.lathe(name, dark, at, axis, [[.82 * w, .017], [.916 * w, .017], [.921 * w, .01]], 10);
            p.lathe(name, chrome, at, axis, [[.89 * w, .011], [w, .011], [w + .002, .009], [w + .002, .0001]], 6);
          }
          p.tube(name, black, plus(a, [s * .77 * w, -.46 * r, 0]), plus(a, [s * 1.06 * w, -.45 * r, 0]), .005, 6, true);
        }
      }
      if (single) p.tube('underbody', dark, [s * .117, r, z], [s * .133, .613, z + .152], .024);
      else if (fine) {
        p.tube(pan, dark, [s * .43, .194, z - .185], [s * .526, r, z], .018);
        p.tube(pan, dark, [s * .43, .194, z + .185], [s * .526, r, z], .018);
      }
    }
  }
  const pipe = CAR_SPEC[id].pipes[0];
  p.lathe(pan, dark, pipe, Z, [[-1.33, .024], [-.82, .028], [-.78, .067], [-.28, .067], [-.26, .028], [0, .028], [0, .021]], p.count(14, 8, 5));
  p.lathe(pan, black, pipe, Z, [[-.01, .024], [-.01, .001]], 8);
}

function coachwork(p: Press, d: Drawing) {
  const { nose, tail, foot, brow, peak, back, jamb, top, belt, crown } = d, spec = CAR_SPEC[d.id], van = d.id === 'royal';
  const fine = !p.lod, far = p.lod === 2, axle = spec.wheelbase / 2, r = spec.radius + .069;
  /** The side and the two ends share these heights, from the sill to the top, so the corners close. */
  const heights = far ? [0, .9, 1] : [0, .05, .28, .685, .765, .774, .791, .87, .92, .987, 1];
  const sill = .192, cut = p.count(20, van ? 10 : 8, van ? 6 : 4), U = steps(cut, -1, 1), F = nose + .085, B = tail - .085;
  const waist = (z: number) => belt + .017 * z - (van ? .129 : .073) * Math.max(0, foot - z) ** 2;
  const width = (z: number) => spec.size[0] / 2 - (van ? .007 : .037) - (van ? .19 : .103) * Math.max(0, -z - .64) ** 2 - .094 * Math.max(0, z - back) ** 2;
  function flank(s: number, z: number, y: number): V {
    const t = (y - sill) / (waist(z) - sill);
    const crease = Math.max(0, 1 - abs(t - .774) / .089);
    const shoulder = .014 * sin(PI * t) + .006 * crease - .011 * t ** 9;
    return [s * (width(z) - .033 * (1 - t) ** 3 + shoulder), y, z];
  }
  const hood = (u: number, t: number, rear = false): V => {
    const z = rear ? back + (B - back) * t : F + (foot - F) * t;
    const taper = .085 * (1 - u ** 6) * (rear ? t : t - 1), h = waist(z);
    return [u * flank(1, z, h)[0], h + (1 - u * u) * .034 + (rear ? 0 : (van ? .018 : .037) * sin(PI * t) * (1 - u ** 8)), z + taper];
  };
  for (const f of sides) {
    const rear = f > 0, name = rear ? 'bootlid' : 'bonnet', z = rear ? B : F;
    p.skin(name, paint, U, steps(p.count(9, 5, 2)), (u, t) => hood(u, t, rear), Y, plan);
    if (!far && !rear) for (const s of sides) {
      // Folded return on the bonnet, a black reveal and two raised press lines.
      const path = steps(fine ? 12 : 6);
      rail(p, body, black, .004, path.map(t => hood(s, t)));
      const ridge = van ? .72 : .83;
      p.skin(name, paint, [-1, 0, 1], path, (u, t) =>
        plus(hood((ridge + .036 * u) * s, t), Y, .001 + (1 - abs(u)) * .009 * sin(t * PI)), Y, plan);
      if (fine) {
        const washer = hood(.43 * s, .914);
        p.box(name, black, washer, [.025, .014, .031], .005);
        for (let i = 0; i < 6; ++i) {
          const u = .54 + .039 * i;
          p.tube(name, black, plus(hood(u * s, .885), Y, .002), plus(hood(u * s, .968), Y, .003), .0045, 5);
        }
      }
    }
    const face = (u: number, v: number): V => {
      const h = hood(u, rear ? 1 : 0, rear);
      const y = mix([0, van && !rear ? .386 + .061 * (1 - u ** 4) : sill, 0], h, v)[1];
      return [u * flank(1, z, y)[0], y, h[2] + f * (.015 * sin(PI * v) - .039 * (1 - v) ** 5) * (1 - u ** 4)];
    };
    p.skin(rear ? 'bootlid' : body, paint, U, heights, face, mul(Z, f), end(f));
    if (!far) rail(p, body, black, .0045, U.map(u => face(u, 1)));
    if (!far && rear) for (const s of sides) {
      const u = s * (van ? .68 : .65);
      rail(p, name, black, .004, steps(8, .165, 1).map(t => plus(face(u, t), Z, .002)));
    }
    if (!far && !van && !rear) for (const s of sides) {
      // Fold the two leather bonnet straps over the lip and into their buckles.
      const strap = (u: number) => .471 * s + .039 * u;
      p.skin(name, 'hide', [-1,1], [.863, .93, 1], (u,t) => plus(face(strap(u), t), front, .006), front);
      p.skin(name, 'hide', [-1,1], [0, .067, .159, .236], (u,t) =>
        plus(hood(strap(u), t), [0, .006, t ? 0 : -.006]), Y);
      const buckle = plus(hood(strap(0), .136), Y, .012);
      const axes: V[] = [X, [0,.966,-.259], [0,.259,.966]];
      p.box(name, 'brass', buckle, [.065,.012,.058], .005, undefined, axes);
      p.box(name, 'hide', plus(buckle, Y, .007), [.047,.004,.041], 0, undefined, axes);
      const rivet = plus(face(strap(0), .908), front, .005);
      p.tube(name, 'brass', rivet, plus(rivet, front, .007), .01, 8, true);
    }
    const bump = rear ? 'bumper_R' : 'bumper_F', y = van && !rear ? .419 : .294, b = rear ? tail : nose;
    const beam = (u: number, t: number): V => [u * (width(z) + .018), y + t, b + f * (.054 - .102 * u ** 8)];
    const line = (m: string, low: number, high: number, offset: number) => p.skin(bump, m, U, [low, high],
      (u, t) => plus(beam(u, t), Z, f * offset), mul(Z, f));
    const h = van ? .055 : .042;
    line(van ? black : chrome, -h, h, 0);
    if (!far) {
      line(van ? chrome : black, -.009, .009, .003);
      for (const s of sides) {
        p.skin(bump, van ? black : chrome, U, [0, 1], (u, v) => plus(beam(u, s * h), Z, -.082 * f * v), mul(Y, s));
        p.box(bump, black, plus(beam(s * .988, 0), Z, -.043 * f), [.048, h * 2 + .008, .144], fine ? .016 : 0);
        const guard = beam(s * (van ? .76 : .48), 0);
        p.box(bump, van ? black : chrome, guard, [van ? .095 : .049, h * (van ? 2.17 : 3.53), .067], fine ? .015 : 0);
        p.box(bump, van ? chrome : black, plus(guard, Z, .033 * f), [van ? .063 : .031, van ? .015 : .123, .017], fine ? .007 : 0);
        if (fine) for (const t of [.34, .84]) {
          const bolt = beam(t * s, 0);
          p.tube(bump, van ? black : chrome, bolt, plus(bolt, Z, .008 * f), .008, 6, true);
        }
      }
    }
    plate(p, bump, [0, rear ? .483 : y, b + f * (rear ? .033 : .068)], .408, f);
  }
  for (const s of sides) {
    const dir = mul(X, s), door = 'door_F' + tag(s), chart = side(s);
    const panel = (name: string, a: number, b: number, skirt = false) => {
      const cols = steps(far ? 1 : 5, a, b);
      const face = (z: number, t: number) => {
        const low = skirt ? .386 - .194 * ((z - F) / (b - F)) ** 4 : sill;
        return flank(s, z, low + (waist(z) - low) * t);
      };
      p.skin(name, paint, cols, heights, face, dir, chart);
      p.skin('interior', black, [a, b], 1, (z, t) => plus(face(z, t), dir, -.017), mul(dir, -1));
    };
    const first = van ? -.627 : -axle + r;
    panel(door, first, jamb); panel(body, jamb, axle - r);
    if (van) panel(body, F, first, true); else panel(body, F, -axle - r);
    panel(body, axle + r, B);
    for (const f of van ? [1] : sides) {
      const z = f * axle, arc = steps(p.count(22, 12, 7), -PI / 2, PI / 2);
      const at = (a: number, t: number): V => {
        const w = z + sin(a) * r, y = spec.radius + r * cos(a);
        return flank(s, w, y + t * (waist(w) - y));
      };
      p.skin(body, paint, arc, far ? [0, 1] : [0, .12, .8, 1], at, dir, chart);
      const lip = (a: number, t: number) => plus(plus(at(a, 0), dir, (van ? .018 : .052) * t), [0, cos(a), sin(a)],
        -.009 * t + .011 * sin(t * PI));
      p.skin(body, van ? paint : black, arc, fine ? [0, .36, .84, 1] : [0, 1], lip,
        (a, t) => [s * (.5 - .84 * cos(t * PI)), cos(a), sin(a)], van ? chart : undefined);
      p.skin('underbody', black, arc, 1, (a, v) => plus(lip(a, 1), dir, -.255 * v), a => [0, -cos(a), -sin(a)]);
      for (const k of sides) {
        const q = lip(k * PI / 2, 1);
        p.box(body, black, [q[0] - s * .023, (sill + q[1]) / 2, q[2]], [.056, q[1] - sill, .02]);
      }
      if (!far) rail(p, body, van ? black : chrome, .008, arc.map(a => lip(a, 1)));
    }
    if (!far) {
      // The Royal's cooling slots and their raised leading edges follow the curve of the wing.
      if (van) for (let i = 0; i < 6; i++) {
        const at = flank(s, -1.03 + .041 * i, .518);
        p.box(body, black, at, [.018, .119, .022], .006);
        p.box(body, chrome, plus(at, [s * .01, .004, -.009]), [.012, .124, .012], .004);
      }
      for (const z of [first, jamb]) rail(p, body, black, .0036, steps(6, sill, waist(z)).map(y => flank(s, z, y)));
      for (const y of [.216, belt - .031]) rail(p, door, chrome, .006, steps(5, first, jamb).map(z => flank(s, z, y)));
      const handle = flank(s, jamb - .135, belt - .087);
      p.box(door, black, handle, [.019, .042, .158], fine ? .009 : 0);
      p.box(door, chrome, plus(handle, dir, .023), [.021, .023, .137], fine ? .009 : 0);
      for (const k of sides) p.tube(door, chrome, plus(handle, Z, k * .055), plus(handle, [s * .024, 0, k * .055]), .012);
      const railEnd = van ? -.57 : -axle + r;
      p.box(body, black, [s * (width(0) - .018), .193, (axle - r + railEnd) / 2], [.057, .042, axle - r - railEnd], fine ? .009 : 0);
      if (fine) {
        const key = plus(handle, Z, .101);
        p.lathe(door, chrome, key, dir, [[0, .016], [.009, .015], [.009, .001]], 12);
        p.box(door, black, plus(key, dir, .009), [.003, .014, .004]);
        // Door card, pull and a little crank for the quarter glass.
        const card: V = [s * (width(0) - .04), .507, (first + jamb) * .5];
        p.box(door, 'interior', card, [.026, .426, jamb - first - .086], .011, hide);
        p.box(door, black, plus(card, dir, -.041), [.068, .049, .318], .018);
        const crank = plus(card, [-s * .014, .073, -.307]);
        p.tube(door, chrome, crank, plus(crank, dir, -.038), .023, 12, true);
        p.tube(door, chrome, plus(crank, dir, -.037), plus(crank, [-s * .037, .032, -.08]), .009);
        p.tube(door, black, plus(crank, [-s * .038, .032, -.08]), plus(crank, [-s * .071, .032, -.08]), .017, 9, true);
        for (const y of [belt - .127, .3]) {
          const at = flank(s, first, y);
          p.box(door, van ? dark : chrome, at, [.021, .035, .093], .006);
          p.tube(door, chrome, plus(at, [s * .014, -.025, 0]), plus(at, [s * .014, .025, 0]), .009, 8, true);
        }
      }
      if (s === (van ? -1 : 1)) {
        const cap = flank(s, van ? 1.477 : .544, van ? .641 : .552);
        p.lathe(body, black, cap, dir, [[-.013, .065], [.009, .062], [.009, .001]], cut);
        p.lathe(body, chrome, cap, dir, [[.008, .051], [.025, .047], [.028, .039], [.028, .001]], cut);
        p.box(body, dark, plus(cap, dir, .03), [.015, .015, .071], fine ? .006 : 0);
      }
    }
    const rear = d.brake[2] - .071;
    const h: V = [s * d.head[0], d.head[1], d.head[2]], brake: V = [s * d.brake[0], d.brake[1], d.brake[2]];
    if (!van) {
      // Let the reflector fall back inside its chrome rim, behind a domed cover.
      const n = p.count(32, 16, 8);
      p.lathe(lamps, black, h, front, [[-.156, .003], [-.103, .11], [-.045, .126], [.001, .126]], n);
      p.lathe(lamps, chrome, h, front, [[-.018, .126], [.006, .127], [.019, .117], [.019, .109], [.002, .104]], n);
      p.lathe(lamps, 'lamp_head', h, front, [[.005, .107], [-.006, .085], [-.015, .039], [-.011, .001]], n,
        ([x, y]) => [.5 - (x - h[0]) * 4.55, .5 - (y - h[1]) * 4.55]);
      if (fine) {
        p.lathe(lamps, 'lamp_glass', h, front, [[.012, .109], [.023, .081], [.031, .001]], n);
        p.lathe(lamps, 'lamp_reflector', h, front, [[-.015, .027], [.005, .024], [.015, .001]], 16);
        for (const a of [0, PI * 2 / 3, PI * 4 / 3]) {
          const q = plus(h, [.114 * sin(a), .114 * cos(a), -.016]);
          p.tube(lamps, dark, q, plus(q, front, .005), .004, 6, true);
        }
      }
      if (!far) lamp(p, lamps, plus(h, [s * .013, -.152, .007]), .041, 'lamp_indicator');
    } else {
      p.box(lamps, chrome, h, [.283, .168, .087], fine ? .023 : 0);
      p.box(lamps, black, plus(h, Z, -.041), [.266, .147, .025], fine ? .012 : 0);
      const lens = plus(h, [-s * .025, 0, -.055]);
      p.box(lamps, 'lamp_head', lens, [.186, .116, .022], fine ? .008 : 0,
        ([x, y]) => [.5 - (x - lens[0]) * 5.28, .5 - (y - lens[1]) * 8.42]);
      if (fine) {
        p.box(lamps, 'lamp_glass', plus(lens, front, .013), [.191, .121, .009], .004);
        for (const t of [-1, 0, 1]) p.box(lamps, chrome, plus(h, [s * .102, .023 * t, -.066]), [.047, .003, .003]);
      }
      p.box(lamps, 'lamp_indicator', plus(h, [s * .102, 0, -.055]), [.048, .116, .021]);
    }
    p.box(lamps, chrome, [brake[0], brake[1], rear + .024], [.13, .266, .13], fine ? .023 : 0);
    for (const [i, kind] of ['lamp_reverse', 'lamp_tail', 'lamp_brake', 'lamp_indicator'].entries())
      p.box(lamps, kind, plus(brake, [0, (i - 1.5) * .061, 0]), [.11, .059, .048], fine ? .011 : 0);
    if (fine) for (const k of sides) {
      p.tube(lamps, dark, plus(brake, [.046 * k, .109, .019]), plus(brake, [.046 * k, .109, .028]), .004, 6, true);
      p.box(lamps, black, plus(brake, [k * .061, 0, .019]), [.007, .244, .014]);
    }
  }
  const high = top - .068;
  // Corners of the roof and four window posts. The front door windows stay down.
  const glass = (f: number, u: number, t: number): V => {
    const q = f > 0 ? hood(u, 0, true) : hood(u, 1);
    return mix(q, [u * crown, high + .029 * (1 - u * u), (f < 0 ? brow : peak) + f * .045 * (1 - u ** 4)], t);
  };
  for (const f of sides) {
    const name = f > 0 ? 'bootlid' : body, pane = (u: number, t: number) => glass(f, u, t), dir = mul(Z, f);
    p.skin('glass', 'glass', U, [0, 1], pane, dir);
    for (const s of sides) {
      const u = .915 * s;
      p.skin(name, paint, [u, s], 1, pane, dir, end(f));
      const q = (t: number) => plus(pane(u, t), dir, .005);
      if (!far) p.tube(name, black, q(0), q(1), .014);
      if (f > 0) continue;
      const pivot = plus(pane(.49 * s, .015), front, .018), wiper = 'wiper_' + tag(s);
      p.node(wiper, pivot);
      p.tube(wiper, black, pivot, plus(pane(.49 * s - .204, .11), front, .022), .006);
      p.tube(wiper, black, plus(pane(.49 * s - .5, .062), front, .023), plus(pane(.49 * s + .1, .139), front, .023), .008);
    }
    for (const t of [0, 1]) {
      const lip = steps(p.count(16, 6, 2), -.92, .92).map(u => pane(u, t));
      rail(p, name, black, .014, lip);
      if (fine) rail(p, name, chrome, .0035, lip.map(v => plus(v, dir, .014)));
    }
  }
  for (const s of sides) {
    const dir = mul(X, s), g = (u: number, t: number) => mix(glass(-1, s, t), glass(1, s, t), u);
    const band = (m: string, a: number, b: number, lo = 0, hi = 1) => p.skin(m === 'glass' ? m : body, m, [a, b], [lo, hi], g, dir, side(s));
    const post = (jamb - foot) / (back - foot);
    band(paint, 0, .047); band('glass', .047, .125); band(paint, post - .018, post + .018);
    if (van) {
      // Deep-drawn infill with a rolled edge where the estate has a quarter window.
      const panel = (u: number, v: number) => {
        const a = Math.max(0, Math.min(1, (Math.min(u,1-u) - .038) / .049));
        const b = Math.max(0, Math.min(1, (Math.min(v,1-v) - .094) / .074));
        return plus(g(post + .018 + (1 - post - .018) * u, v), dir, -.016 * a * b);
      };
      if (far) band(paint, post + .018, 1);
      else p.skin(body, paint, [0,.038,.05,.081,.087,.5,.913,.919,.95,.962,1],
        [0,.094,.111,.158,.168,.832,.842,.889,.906,1], panel, dir, side(s));
      p.skin('interior', black, [post + .018, 1], 1, (u, t) => plus(g(u, t), dir, -.025), mul(dir, -1));
    }
    else { band('glass', post + .018, .93); band(paint, .93, 1); }
    if (!far) {
      for (const u of [0, .047, .125, post - .018, post + .018, ...(van ? [] : [.93]), 1]) p.tube(body, u === 0 || u === 1 ? chrome : black, g(u, 0), g(u, 1), .009);
      p.tube(body, chrome, g(0, 0), g(1, 0), .013);
      p.tube(body, black, g(0, 1), g(1, 1), .018);
      for (const u of [.125, post - .018]) p.tube(body, chrome, plus(g(u, 0), dir, .009), plus(g(u, 1), dir, .009), .004);
      if (fine) {
        p.box(body, black, g(.119, .345), [.039, .057, .027], .007);
        p.tube(body, chrome, g(.116, .327), plus(g(.116, .327), [s * .014, .016, -.055]), .008, 6, true);
      }
    }
    const at = g(.04, .24), mirror = 'mirror_' + tag(s);
    p.node(mirror, at);
    p.tube(mirror, chrome, at, plus(at, dir, .143), .013);
    const centre = plus(at, [s * .15, .023, 0]);
    const pivot: V = [-s * .216, 0, .976], basis = [[.976, 0, .216 * s] as V, Y, pivot];
    p.box(mirror, van ? black : chrome, centre, [.153, .101, .061], fine ? .023 : 0, undefined, basis);
    if (fine) {
      p.box(mirror, black, plus(centre, pivot, .03), [.142, .093, .015], .007, undefined, basis);
      p.lathe(mirror, black, at, dir, [[-.021, .038], [.015, .034], [.031, .017]], 12);
      p.lathe(mirror, chrome, at, dir, [[.05, .016], [.072, .016]], 12);
    }
    p.box(mirror, 'mirror', plus(centre, pivot, fine ? .039 : .032), [.13, .081, .005], 0, undefined, basis);
  }
  const roof = (u: number, t: number) => plus(mix(glass(-1, u, 1), glass(1, u, 1), t), Y,
    (.039 + .029 * u * u) * (1 - u ** 8) * (1 - (2 * t - 1) ** 6));
  const rows = far ? [0, .5, 1] : [0, .046, .16, .45, .8, .95, 1];
  p.skin(body, paint, U, rows, roof, Y, plan);
  p.skin('interior', black, steps(6, -1, 1), rows, (u, t) => plus(roof(u, t), Y, -.012), mul(Y, -1));
  for (const s of sides) p.tube(body, chrome, roof(s, 0), roof(s, 1), .013);
}

function cabin(p: Press, van: boolean) {
  const fine = !p.lod, n = p.count(32, 16, 8), y = van ? .798 : .739, hub: V = [.3, y, -.271], inward: V = [0, .375, .927];
  const pad = (at: V, size: V, angle = 0) => p.box('interior', 'interior', at, size, fine ? .036 : 0, hide, [X, [0, cos(angle), sin(angle)], [0, -sin(angle), cos(angle)]]);
  pad([0, y - .113, -.552], [1.302, .231, .259]);
  // The van's scuttle comes down further back.
  pad([0, y - .012, van ? -.581 : -.611], [1.31, .064, van ? .23 : .29]);
  p.box('interior', black, [0, y - .24, -.567], [1.294, .476, .053]);
  p.box('interior', black, [0, y - .262, van ? 1.65 : 1.228], [1.286, .523, .087]);
  for (const s of sides) {
    pad([.3 * s, van ? .387 : .328, .113], [.484, .139, .479]); pad([.3 * s, y - .071, .453], [.491, .576, .129], .167);
    if (fine) {
      pad([.3 * s, y + .248, .516], [.238, .145, .108], .167);
      for (const k of sides) {
        const x = .3 * s + .159 * k;
        p.tube('interior', van ? 'kid' : 'hide', [x, y - .314, .342], [x, y + .171, .428], .011);
        const post: V = [.3 * s + .076 * k, y + .127, .492];
        p.tube('interior', chrome, post, plus(post, Y, .148), .009);
      }
      for (let i = 0; i < 6; i++) {
        const edge = [.3 * s - .159, y - .245 + .067 * i, .352 + .0114*i] as V;
        p.tube('interior', black, edge, plus(edge, X, .318), .0035, 5);
      }
      p.box('interior', chrome, [s * .29, y - .32, .066], [.311, .061, .365]);
    }
  }
  if (van) {
    p.box('interior', black, [0, .628, 1.108], [1.351, .058, 1.218]);
    for (let i = -3; i <= 3; i++) p.box('interior', dark, [i * .165, .663, 1.097], [.044, .012, 1.161]);
  }
  const wheel = 'steering_wheel'; p.node(wheel, hub);
  p.tube('interior', black, plus(hub, inward, -.385), hub, .026);
  p.lathe(wheel, black, hub, inward, [[-.032, .138], [-.021, .152], [0, .138], [-.021, .123], [-.032, .138]], n);
  for (const t of [0, PI, -.5 * PI]) p.tube(wheel, dark, hub, plus(hub, [.14 * cos(t), .129 * sin(t), -.052 * sin(t)]), .017);
  p.lathe(wheel, chrome, hub, inward, [[-.019, .043], [.011, .047], [.015, .004]], 12);
  if (fine) {
    p.lathe(wheel, black, hub, inward, [[.011, .036], [.017, .035], [.018, .001]], 24);
    p.lathe(wheel, 'plate', hub, inward, [[.019, .031], [.019, .0001]], 24, ([x, y0, z]) =>
      [.875 + (x - hub[0]) * 4, .867 - ((y0 - y) * .927 - (z - hub[2]) * .375) * 3.4]);
  }
  for (const s of sides) {
    const a: V = [.303 + s * .072, y + .025, -.408], r = .062, name = s < 0 ? 'needle_rpm' : 'needle_speed';
    p.lathe('interior', black, a, inward, [[-.098, .07], [.003, .07], [.004, r]], n);
    p.lathe('interior', chrome, a, inward, [[.006, .066], [.006, .059]], n);
    p.lathe('interior', 'dash', a, inward, [[.001, r], [.001, .0001]], n, ([x, y, z]) => [((s > 0 ? 384 : 0) + 192 * (1 + (x - a[0]) / r)) / 1024, 192 * (1 - ((y - a[1]) * .927 - (z - a[2]) * .375) / r) / 1024]);
    p.node(name, a); p.box(name, 'scarlet', plus(a, [-.021, -.016, .017]), [.056, .005, .004], 0, undefined,
      [[.707, .656, -.265], [-.707, .656, -.265], inward]);
    if (fine) p.tube('interior', black, a, plus(a, inward, .018), .008, 8, true);
  }
  // The two needles and the wheel turn about their own columns.
  for (const name of [wheel, 'needle_rpm', 'needle_speed']) {
    const node = p.node(name), a = 22 * PI / 180;
    node.rotation = [-sin(a / 2), 0, 0, cos(a / 2)];
    for (const part of node.parts) for (const v of [part.position, part.normal]) for (let i = 1; i < v.length; i += 3) {
      const y = v[i], z = v[i + 1]; v[i] = cos(a) * y - sin(a) * z; v[i + 1] = sin(a) * y + cos(a) * z;
    }
  }
  if (fine) {
    const dash = 'interior';
    for (const s of sides) {
      p.box(dash, black, [s * .467, y + .021, -.654], [.248, .008, .068], .003);
      for (let i = -3; i <= 3; i++) p.box(dash, dark, [s * .467 + i * .032, y + .026, -.654], [.008, .006, .054]);
    }
    // The little oil and water faces are on the same sheet as the live clocks.
    for (const i of [0, 1]) {
      const at: V = [-.095 + .104 * i, y - .072, -.42];
      p.lathe(dash, chrome, at, Z, [[-.012, .047], [.009, .047], [.013, .043], [.012, .039]], 20);
      p.lathe(dash, 'dash', at, Z, [[.011, .041], [.011, .0001]], 20,
        ([x, y0]) => [.875 + 3 * (x - at[0]), .125 + i * .25 - 3 * (y0 - at[1])]);
    }
    p.skin(dash, 'dash', 1, 1, (u, v) => [-.565 + u * .36, y - .024 - .036 * v, -.42], Z,
      (_, u, v) => [.01 + .46 * u, .641 + .048 * v]);
    p.skin(dash, 'plate', 1, 1, (u, v) => [-.548 + u * .334, y - .14 - .054 * v, -.421], Z,
      (_, u, v) => [.01 + .46 * u, .726 + .082 * v]);
    for (const x of [-.54, -.465, -.391, -.316, -.243]) {
      const a: V = [x, y - .09, -.413];
      p.tube('interior', chrome, plus(a, Z, -.03), a, .018);
      p.tube('interior', black, a, plus(a, [0, .02, .019]), .0075, 6, true);
    }
    p.tube('interior', chrome, [0, .322, -.138], [0, .61, -.026], .011);
    p.tube('interior', black, [0, .61, -.026], [0, .641, -.026], .027, 10, true);
    const at: V = [0, y + .415, -.216];
    p.tube('interior', dark, plus(at, [0, .09, -.042]), at, .009);
    p.box('interior', black, at, [.228, .066, .032], .011);
    p.box('interior', 'mirror', plus(at, Z, .017), [.211, .051, .003]);
  }
}

export async function small(d: Drawing) {
  const spec = CAR_SPEC[d.id], dir = 'assets/car/' + d.id + '/', van = d.id === 'royal';
  mkdirSync(dir + 'tex', { recursive: true });
  const paired = ([x, y, z]: V): V[] => sides.map(s => [s * x, y, z]);
  for (const lod of [0, 1, 2]) {
    const p = new Press(lod);
    wheels(p, d.id); coachwork(p, d); cabin(p, van); d.finish(p);
    const tris = [...p.nodes.values()].flatMap(n => n.parts).reduce((v, a) => v + a.index.length / 3, 0);
    const materials = new Set([...p.nodes.values()].flatMap(n => n.parts.map(a => a.material)));
    console.log(d.id, lod, tris, p.nodes.size, materials.size);
    p.write(dir + (lod ? 'car_lod' + lod : 'car') + '.glb');
  }
  const proxy = new Press(2);
  proxy.box(body, paint, [0, .467, (d.nose + d.tail) / 2], [1.411, .62, d.tail - d.nose], .131, plan);
  proxy.box(body, paint, [0, 1, (d.brow + d.peak) / 2], [1.271, 2 * (d.top - 1), d.peak - d.brow + .206], .104, plan);
  proxy.box(body, black, van ? [0, 1.63, .723] : [.055, 1.835, .322], van ? [1.01, .41, 1.112] : [.857, .969, .72], .101);
  proxy.write(dir + 'car_proxy.glb');
  await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: paired(d.head), drive: [] }, exhaust: spec.pipes, brake: paired(d.brake) }, null, 1));
  const panel = { id: d.id, plate: d.number, legend: d.legend, maker: spec.maker.toUpperCase(), name: spec.name.toUpperCase(), limit: spec.limit, open: !van };
  for (const cmd of [['art/range/paint.py', JSON.stringify(panel), '--clay'], ['art/range/small.py', d.id]])
    if (Bun.spawnSync(['python3', ...cmd], { stderr: 'inherit' }).exitCode) throw new Error('paint');
  const file = dir + 'tex/materials.json', materials = await Bun.file(file).json();
  Object.assign(materials, crewMaterials, {
    hide: { base: [.23, .065, .021], roughness: .58 }, cord: { base: [.78, .55, .28], roughness: .87 },
    brass: { base: [.81, .46, .096], metallic: .72, roughness: .28 },
    damask: { textures: { color: 'damask.webp', normal: 'damask_nrm.jpg' }, roughness: .87 },
  });
  materials.lamp_head.textures = { color: 'reflector.webp', normal: 'reflector_nrm.jpg' };
  if (van) {
    delete materials.damask;
    materials.souvenir = { textures: { color: 'souvenirs.webp' }, roughness: .54 };
    materials.rim.base = [.52, .55, .57];
  } else {
    materials.carpet = { textures: { color: 'rug.webp' }, roughness: .95 };
    materials.rim.base = [.83, .746, .534];
  }
  await Bun.write(file, JSON.stringify(materials, null, 1));
}
