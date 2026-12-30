import { KNOT } from '../shed/crew.ts';
import { Cut, Panel, Piece, hill, samples, stitch, tau } from './cut.ts';

const { sin, cos, PI, max } = Math;

export function wrap(u: number, v: number) {
  const a = u - .33 * (v - .5), front = max(0, cos(a)), twist = .11 * sin(2 * a) + .055 * sin(5 * a);
  const ridge = sin(PI * (2 * v + twist * sin(PI * v))), dip = ridge * ridge;
  const r = .091 + (.033 + .013 * front * front) * sin(PI * v) + .016 * dip + .003 * sin(6*a + 13*v);
  const y = .473 + .113 * v - .017 * sin(2 * a) + .021 * front * v + .005 * sin(3 * a + 9 * v);
  return stitch([r * sin(a), y, -.009 - (r + .017 * front) * cos(a)], .125 * u, .154 * v, 0, 0, 0, .64 + .34 * dip, .26 * dip);
}

/** Two turns of wool, with the ends still on the pivot that flies free in a fall. */
export function scarf(k: Cut) {
  const meridians = samples(k.pick(44, 20, 10), -PI, PI);
  const turns = k.pick(20, 10, 4);
  k.sew(Piece.Scarf, Panel.Scarf, meridians, samples(turns), wrap, true);
  const hood = [[.462,.205,.18], [.502,.199,.174], [.531,.176,.151], [.538,.145,.136], [.532,.124,.115], [.517,.093,.09]];
  k.sew(Piece.Hatch, Panel.Facing, meridians, hood.map((_,i) => i), (a,i) => {
    const [h, w, d] = hood[i], crease = .008 * sin(6*a + .69*i);
    return stitch([w*sin(a), h + crease - .027*cos(a)**2, -d*cos(a)], a*.14, h, 0, 0, 0, .74 + 13*crease, i === 2 ? .81 : .12);
  }, true);
  // One end doubles over the other at the shoulder. Pull the two sides of the knot into the crease.
  k.sew(Piece.Tails, Panel.Knot, samples(k.pick(16, 9, 5), 0, tau), samples(k.pick(12, 7, 3)), (a, v) => {
    const l = .086 * (v - .5), fold = hill(12 * (v - .5 + .176 * cos(a)));
    const r = .006 + (.041 - .011 * fold + .003 * cos(3*a - 6*v)) * sin(v*PI) ** .67;
    const x = sin(a) * r, y = -cos(a) * r;
    return stitch([KNOT[0] + .57*l + .82*x, KNOT[1] + .267*l + y, KNOT[2] + .82*l - .57*x],
      a * .04, v * .112, 0, 0, 0, .93 - .29 * fold, .23);
  });
  if (k.level === 2) return;
  const bone = 11;
  for (const s of [-1, 1]) {
    // The ends have different lengths and never lie quite flat.
    const across = k.level ? [-1, -.2, .45, 1] : [-1, -.94, -.83, -.56, -.31, -.12, .24, .45, .73, .94, 1];
    k.sew(Piece.Tails, Panel.Tail, across, samples(k.level ? 7 : 18), (u,v) => {
      const twist = .34 + v * (s * .87 - .53), w = .032 * (.55 + .45 * v);
      const x = (.119 + s * .026) * v + w * u * cos(twist);
      const y = (.011 + s * .018) * v + .018 * sin(v * 7 + s) * v + w * u * sin(twist) - .005 * u * u + .005 * sin(6 * u + 4 * v);
      const z = (.155 + .035 * s) * v + .004 * sin(u * 4.8) * v;
      return stitch([x, y, z], .032 * u, .23 * v, bone, bone, 0, .88 + .09 * cos(u * 7), .23, .44, v);
    }, true, false);
    // The sidecar has two much longer scarves, anchored in the middle of each back.
    k.sew(Piece.LongTails, Panel.Tail, across, samples(k.level ? 11 : 26), (u, v) => {
      const w = s < 0 ? .038 : .031, turn = v * 1.43 - .78 * cos(9*v + s);
      const x = u * w * cos(turn) + (s < 0 ? .069 * sin(v*6) : .098) * v;
      const y = .038*sin(9*v) - (s < 0 ? .035 : .092)*v + w * u * sin(turn) - .005*u*u + .004*sin(6*u+11*v);
      const z = (s < 0 ? .58 - .032*u*u : .384) * v;
      return stitch([x, y, z], .032*u, .23*v, bone, bone, 0, .88 + .1*cos(u*7), .23, .44, v);
    }, true, false);
  }
}
