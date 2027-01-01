/** A shaved flotation tyre. Each cleat starts at the centre, follows the crown and turns down over the shoulder.
 * The rubber is drawn round here. The weight on each individual hub puts a crease in the wall in car.ts. */
import { MATADOR, prizeScale } from '../../shared/monsters.ts';
import type { Node } from '../glb.ts';
import { truckPatterns } from '../trucktyres.ts';
import { rope, web } from './jet.ts';
import { prizeDrawing } from './rig.ts';
import { Kit, tau, type Pair, type V } from './kit.ts';

// The prize car keeps its chevrons, dish and bolts. Scale the bead with the rim, not the outer radius.
// Use the two straps and the rim finish again to leave room in the table of forty materials.
const finish: Record<string, string> = { ring_gravel: web, ring_snow: rope, steel_worn: 'metal_bright' };
export function matadorTyres(wheels: Node[], level: number) {
  const gravel = wheels[0].parts.filter(p => p.material === 'tyre');
  return truckPatterns(MATADOR.radius, MATADOR.tyre, .30 * prizeScale, level, gravel).map(parts => {
    for (const p of parts) {
      p.material = finish[p.material] ?? p.material;
      if (p.material !== 'tyre' || parts === gravel || !p.uv) continue;
      // The lorry drawing crops two .432-wide prints from a road-car tyre. Give each the whole mould.
      for (let i = 0; i < p.uv.length; i += 2) {
        const v = p.uv[i + 1];
        if (v !== .5) p.uv[i] = .5 + (p.uv[i] - (v < .5 ? .994 : .438)) / .432;
      }
    }
    return wheels.map(wheel => ({ ...wheel, parts }));
  });
}

export const cleats = { stilts: 19, pogo: 15, sixpence: 17 };
export function wheel(k: Kit, side: number, at: V, rim?: string) {
  const [x, r, z] = at, w = k.spec.tyre, near = !k.lod, far = k.lod === 2, n = cleats[k.id];
  const old = k.id === 'stilts', light = k.id === 'pogo', black = 'tyre', steel = 'metal_bright', recess = 'metal_dark';
  const base = r - (old ? .052 : light ? .067 : .058), spokes = old ? 10 : light ? 6 : 8;
  // On the short chassis leave a flat for the ring, from .754 to .79 of the rolling radius.
  const short = k.spec === prizeDrawing, crown = far ? r : base;
  const section: Pair[] = short ? [
    [-w * .79, .297], [-w, .52 * r], [-w, .84 * r], [-w * .8, crown - .018], [-w * .55, crown],
    [w * .55, crown], [w * .8, crown - .018], [w, .84 * r], [w, .52 * r], [w * .79, .297],
  ] : far ? [[-.802 * w, .305], [-w, r - .198], [-.77 * w, r - .024],
    [.77 * w, r - .024], [w, r - .198], [.802 * w, .305]] : near ? [
    [-w * .79, .297], [-w * .962, .417], [-w, .523], [-w * .96, base - .079], [-w * .794, base - .016],
    [-w * .56, base], [w * .56, base], [w * .794, base - .016], [w * .96, base - .079],
    [w, .523], [w * .969, .423], [w * .867, .343], [w * .81, .297],
  ] : [[-w * .79, .297], [-w, .51], [-w * .84, base - .028], [0, base + .008],
    [w * .84, base - .028], [w, .51], [w * .79, .297]];
  // Both walls use the same mould. Keep the lettering below the coloured tyre ring, even on Matador.
  k.dark(far ? 1 : .86, () => k.lathe(black, at, section, k.pick(2 * n + 6, n + 5, 11), [.32, r]));
  if (!far) {
    // Across the wheel, drop at the outside of the bar, step round the tyre and half the width of the cutting face.
    const slices = near ? [[.009, .007, -.119, .043], [.545, short ? 0 : .001, .048, .062], [.829, .018, .121, .059],
      [.986, .136, .153, .045]] : [[.023, 0, -.123, .055], [.759, .011, .106, .068], [.986, .143, .147, .057]];
    // Soil stays dark at the root of each block. The cut face wears bright on the road.
    const faceLight = near ? [.29, .75, 1, .98, .29] : [.36, 1, 1, .36], otherLight = [...faceLight].reverse();
    for (let i = 0; i < n; i++) k.both(s => {
      const a = tau * (i + s * (old ? .116 : .045)) / n, thick = old ? .89 : 1;
      const rows = slices.map(([u, drop, skew, width]) => {
        const angle = a + (light ? 1.09 : old ? .71 : .94) * skew / r;
        const point = (across: number, depth: number, lead: number): V => {
          const b = angle + lead * width * thick / r, h = r - drop - depth;
          return [x + s * w * across, r + h * Math.cos(b), z + h * Math.sin(b)];
        };
        const root = u - .096 * u ** 4, deep = r - base + .021;
        // Viewed down the axle from outside. A small flat catches light on the leading edge.
        const row = [point(root, deep, -1.26), point(u, near ? .013 : 0, -1), point(u, 0, 1), point(root, deep, 1.24)];
        if (near) row.splice(2, 0, point(u, 0, -.724));
        return s > 0 ? row : row.reverse();
      });
      k.rail(black, rows, s > 0 ? faceLight : otherLight);
    });
  }
  const lip = w * .879, dish = lip - .11;
  const face = (d: number, y = 0, l = 0): V => [x + d * side, r + y, z + l];
  const spin = (mat: string, pairs: Pair[], count: number) => k.lathe(mat, at, side > 0 ? pairs : pairs.reverse().map(([d, r]): Pair => [-d, r]), count);
  const centre = rim ?? (old ? 'rim' : light ? 'metal_dark' : 'secondary'), ring = rim ?? (old ? steel : 'accent');
  k.tube(recess, face(-lip), face(dish), .307, .305, k.pick(18, 13, 9));
  if (far) {
    k.tube(centre, face(dish - .01), face(lip), .315, .282, 9);
    k.tube(steel, face(lip), face(lip + .077), .126, .108, 6); return;
  }
  const six = k.id === 'sixpence', m = k.pick(six ? 24 : 32, 16, 9);
  spin(ring, [[lip - .068, .311], [lip - .009, .338], [lip + .021, .335], [lip + .025, .29], [lip, .277], [dish, .29]], m);
  k.dark(.74, () => k.tube(centre, face(dish), face(lip - .033), .303, .291, m));
  k.tube(light ? ring : recess, face(lip - .036), face(lip), .192, .17, k.pick(six ? 19 : 24, 9, 6));
  k.tube(steel, face(lip - .013), face(lip + .068), .126, .103, k.pick(six ? 15 : 24, 8, 6));
  if (!near) return;
  spin(steel, [[lip + .004, .305], [lip + .029, .299], [lip + .029, .286], [lip, .281]], m);
  k.tube('trim', face(lip + .067), face(lip + .071), .075, .074, six ? 10 : 18);
  k.tube(ring, face(lip + .068), face(lip + .076), .061, .057, 6);
  for (let j = 0; j < spokes; j++) {
    const t = tau * j / spokes, y = Math.cos(t), l = Math.sin(t);
    const size = light ? .049 : .039;
    // The dark centre and the bevel of the pressed holes catch different sides of the sky.
    k.tube(recess, face(lip - .035, y * .231, l * .231), face(lip - .021, y * .231, l * .231), size * 1.09, size * .92, six ? 7 : 12);
    k.dark(.48, () => k.tube('trim', face(lip - .023, y * .231, l * .231), face(lip - .02, y * .231, l * .231), size * .82, size * .8, six ? 6 : 10));
    if (light) {
      const a = t + Math.PI / spokes, p = face(lip - .009, .223 * Math.cos(a), .223 * Math.sin(a));
      k.rotate(p, [a + .195, 0, 0], () => k.box('accent', p, [.043, .149, .041], .008));
    }
  }
  for (let j = 0; j < 12; j++) {
    const t = tau * j / 12, a = Math.cos(t), b = Math.sin(t);
    k.tube(old ? steel : 'rim', face(lip - .004, .147 * a, .147 * b), face(lip + .032, .147 * a, .147 * b), .016, .016, 6);
    k.tube(light ? steel : recess, face(lip + .02, .316 * a, .316 * b), face(lip + .036, .316 * a, .316 * b), .011, .011, 5);
  }
  k.tube('trim', face(lip - .048, -.19, .083), face(lip + .056, -.193, .091), .011, .008, 5);
}
