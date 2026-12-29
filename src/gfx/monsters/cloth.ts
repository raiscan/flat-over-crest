/** Count across in folds and down from a tight stitch (0) to the free edge (1).
 * A wide, soft ridge goes back on itself almost to a knife edge. */
import type { BodyKit, Sign, V } from './body.ts';
import { add } from './kit.ts';

export function fold(u: number, v: number, count: number) {
  const a = u * count, crest = Math.abs(Math.sin(Math.PI * a)) ** .74;
  const shift = (.116 * Math.sin(2.17 * a) + .088 * v * Math.sin(3.29 * a)) * Math.sin(Math.PI * u);
  const depth = (.077 + .923 * v * v) * (.84 + .16 * Math.sin(1.67 * a));
  return { along: u + shift / count, lift: depth * (crest - .44) };
}

export function cloth(cols: number, rows: number, at: (u: number, v: number) => V) {
  return Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => at(i / cols, j / rows)));
}

/** The turned edge shows the lining, with a running stitch just above it. */
export function stitch(p: Sign, ink: string, y: number, n: number, width = 1.3) {
  for (let i = 0; i < n; i++) p.line(ink, width, [(i + .19) * 100 / n, y], [(i + .77) * 100 / n, y]);
}

export function strip(k: BodyKit, mat: string, cuts: number, at: (u: number, edge: number) => V, inside: V) {
  k.rail(mat, Array.from({ length: cuts + 1 }, (_, i) => {
    const a = at(i / cuts, 0), b = at(i / cuts, 1);
    return [a, b, add(b, inside), add(a, inside)];
  }));
}
