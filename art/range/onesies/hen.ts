/** Gran put the knitting down just long enough to have her hair done. The spectacles go over the visor. */
import { type Press, type V, Y, plus, steps } from '../press.ts';
import { shell, sides } from '../motorcycle.ts';
import { rail } from '../open.ts';
import type { Suit } from './suit.ts';

const { PI, sin, cos } = Math, hat = 'crew_pig_head', bag = 'suit_0', tail = 'suit_1', comb = 'suit_2';
export const hen: Suit = {
  id: 'gran',
  cloth: { coat: 'russet', limbs: 'russet', hood: 'cream', belly: 'cream', trim: 'claret', mitts: 'ochre', boots: false },
  dyes: {
    russet: { base: [.49, .102, .022], roughness: .94 }, red: { base: [.85, .018, .023], roughness: .84 },
    cream: { base: [.98, .77, .448], roughness: .93 }, curl: { base: [.99, .975, .91], roughness: .9 },
    ochre: { base: [.985, .397, .019], roughness: .66 }, claret: { base: [.14, .014, .023], roughness: .44, clearcoat: .28 },
    brass: { base: [.94, .53, .14], metallic: .67, roughness: .31 }, umber: { base: [.093, .032, .019], roughness: .82 },
  },
  draw,
};

function draw(p: Press) {
  const fine = !p.lod, far = p.lod === 2;
  const tuft = (name: string, m: string, x: number, y: number, z: number, w: number, h: number, d: number, lean = 0) =>
    p.skin(name, m, p.count(10, 7, 5), steps(p.count(7, 5, 3), -1.567, 1.567),
      (u, a) => [x + w * cos(a) * sin(2 * PI * u) + lean * sin(a), y + h * sin(a), z + d * cos(a) * cos(2 * PI * u)],
      (u, a) => [cos(a) * sin(2 * PI * u), sin(a), cos(a) * cos(2 * PI * u)], undefined, 1, true);
  for (const a of steps(10, -1.98, 1.98)) {
    const x = sin(a), z = cos(a);
    tuft(hat, 'curl', .164 * x, .061 + .022 * cos(9 * a), .18 * z, .074, .091, .072);
    tuft(hat, 'curl', .137 * x, .153 + .018 * sin(7 * a), .137 * z, .079, .073, .086);
    if (!far) tuft(hat, 'wool', .149 * x, -.03, .149 * z, .062, .057, .063);
  }
  for (const s of sides) {
    tuft(hat, 'curl', s * .071, .149, -.067, .079, .065, .068);
    tuft(hat, 'red', s * .028, -.14, -.144, .031, .066, .03, .009 * s);
    // Fine wire arms go through the curlers.
    const lens: V = [s * .076, .017, -.201], axis: V = [.24 * s, 0, -.971];
    p.lathe(hat, 'claret', lens, axis, [[-.009, .073], [.006, .073], [.007, .061], [-.006, .061]], p.count(28, 16, 10));
    if (!far) {
      p.lathe(hat, 'brass', lens, axis, [[.007, .072], [.009, .069], [.009, .065]], p.count(24, 16, 8));
      rail(p, hat, 'claret', .007, [[s * .147, .039, -.181], [s * .17, .045, -.146], [s * .176, .009, -.027]]);
    }
  }
  p.tube(hat, 'brass', [-.014, .024, -.218], [.014, .024, -.218], .006);
  shell(p, hat, 'ochre', [[-.318, .004, -.09, -.084], [-.245, .067, -.09, -.045], [-.19, .085, -.091, -.039], [-.133, .059, -.083, -.042]]);
  shell(p, hat, 'ochre', [[-.289, .012, -.105, -.095], [-.206, .069, -.139, -.097], [-.137, .055, -.114, -.09]]);
  for (let i = 0; i < 4; i++) {
    const h = [.076, .13, .117, .089][i], x = .032 * sin(i * 2.68);
    tuft(comb, 'red', x, h * .51, i * .077 - .113, .049, h, .061, x);
  }
  // Two rows of knitted flecks on every limb. Tuck the last row under the cuffs.
  for (const s of sides) {
    const suffix = s < 0 ? '_L' : '_R', shin = 'crew_pig_shin' + suffix;
    if (!far) for (const [limb, r, l] of [['arm', .079, .225], ['sleeve', .061, .174], ['thigh', .094, .33], ['shin', .075, .31]] as const) {
      const node = 'crew_pig_' + limb + suffix;
      for (let j = 0; j < (fine ? 4 : 2); j++) for (let i = 0; i < 7; i++) {
        const a = (i + (j % 2) * .5) * PI * 2 / 7, y = -.045 - l * (j + .25) / (fine ? 4 : 2);
        p.skin(node, 'cream', [-1, 0, 1], [0, 1], (u, v) => {
          const t = a + .209 * u, w = r * (1.035 - .117 * -y / l) + .004;
          return [w * sin(t), y + .01 * Math.abs(u) + v * .018, .005 + w * cos(t)];
        }, [sin(a), 0, cos(a)]);
      }
    }
    shell(p, shin, 'claret', [[-.209, .024, -.473, -.444], [-.184, .063, -.49, -.423], [-.091, .072, -.49, -.406], [-.016, .067, -.489, -.373], [.066, .054, -.49, -.401]]);
    p.box(shin, 'kid', [0, -.489, -.069], [.135, .022, .264], far ? 0 : .011);
    if (!far) {
      p.box(shin, 'umber', [0, -.41, -.079], [.136, .03, .026], .009);
      p.box(shin, 'brass', [s * .068, -.409, -.079], [.009, .024, .026]);
    }
    // The little barred flight feathers are stitched to the sleeve.
    for (let i = 0; i < 4; i++) {
      const x = .069 * s, y = -.041 - .056 * i;
      tuft('crew_pig_arm' + suffix, i === 3 ? 'cream' : 'russet', x, y, .051, .043, .091, .116, -.028 * s);
    }
  }
  // A feather duster below the number. Curve the tips away from the bib.
  for (let i = -3; i <= 3; i++) {
    const a = i / 3, long = .434 - .109 * a * a;
    const feather = (u: number, v: number): V => {
      const w = .011 + .069 * sin(PI * Math.pow(v, 1.52)) ** .53;
      return [a * .268 * v + w * u, v * v * (.174 - .135 * a * a) + .044 * u * u * v - .049 * a * u * v, long * v - .013 * u * u];
    };
    const across = steps(p.count(6, 4, 2), -1, 1), along = steps(p.count(7, 4, 2));
    for (const side of [Y, [0, -1, 0] as V]) {
      p.skin(tail, i % 2 ? 'umber' : 'russet', across, [...along.slice(0, -1).map(t => t * .881), .881], feather, side);
      p.skin(tail, 'cream', across, [.881, .965, 1], feather, side);
    }
    if (fine) rail(p, tail, 'cream', .003, along.map(t => plus(feather(0, t), Y, .003)));
  }
  // The gold clasp, piping and two stiff leather handles are all one piece on the crook of her arm.
  p.box(bag, 'claret', [0, -.245, 0], [.301, .219, .142], far ? 0 : .046);
  for (const s of sides) {
    rail(p, bag, 'claret', .012, steps(p.count(17, 10, 5), 0, PI).map(a => [.097 * cos(a), -.153 + .213 * sin(a), .035 * s]));
    p.box(bag, 'brass', [0, -.142, s * .027], [.253, .023, .024], far ? 0 : .009);
    tuft(bag, 'brass', .017 * s, -.117, .009 * s, .019, .019, .019);
    if (!far) {
      p.box(bag, 'umber', [0, -.231, s * .069], [.268, .128, .017], .008);
      p.box(bag, 'brass', [0, -.242, s * .081], [.055, .044, .011], .005);
      p.tube(bag, 'claret', [0, -.241, s * .08], [0, -.241, s * .09], .009, 8, true);
    }
  }
}
