/** bun tools/price.ts <car>  (or all). Read gains from the checkout on the bench.
 * Prices are written on the car's line. None of this work belongs in the game. */
import { resolve } from 'node:path';
import type { GAINS } from '../src/shared/privateer/gains.ts';
import { GROUP, GROUPS } from '../src/shared/privateer/parts.ts';

type Reading = NonNullable<(typeof GAINS)[keyof typeof GAINS]>;
const mix = (mile: readonly number[]) => .5 * mile[0] + .3 * mile[1] + .2 * mile[2];
// Timed miles of the first price list. The first two are the gold end of the scale.
// As supplied, with all the work done, pounds, parts multiplier. Tyres are a choice of ground.
const scale = [
  [74.95, 72.251, 44000, 1.6], [76.89, 72.861, 38000, 1.6],
  [77.01, 74.671, 8500, 1.05], [77.37, 74.901, 10500, 1.05], [77.99, 73.977, 11500, 1.15],
  [78.29, 74.862, 6600, 1], [78.58, 74.532, 6200, 1.05], [78.77, 74.490, 6400, 1.05],
  [79.03, 73.909, 5600, 1.15], [79.77, 75.275, 4800, 1], [81.13, 76.993, 4400, .95],
  [82.85, 79.006, 2600, .55], [83.26, 79.328, 1900, .5], [84.67, 73.502, 12500, 1.3], [88.35, 77.608, 1400, .75],
];
const sum = (flat: boolean) => GROUPS.filter(g => !!GROUP[g].flat === flat).flatMap(g => GROUP[g].steps).reduce((n, s) => n + s.price, 0);
const fixed = sum(true), parts = sum(false);
const except: Record<string, [number, number]> = { pip: [420, .3], errand: [900, .4], dripper: [2200, .45] };

export function priceOf(id: string, { mile, by }: Reading) {
  const sold = mix(mile), full = mix(mile.map((s, k) => {
    for (const [g, steps] of Object.entries(by)) if (g !== 'tyres') for (const row of steps) s *= 1 - row[k] / 1000;
    return s;
  }));
  if (!(sold > 0 && full > 0 && Number.isFinite(sold + full))) throw new Error(`No complete mile for ${id}`);
  // Least squares in log pounds on the thirteen ordinary tickets. For the full bill
  // the coefficient of the first mile was effectively zero. Fit the bill before rounding the parts.
  const quick = 75.62 - full;
  let price = Math.round(53.22 * Math.exp(.0552 * (80.54 - sold) + .2477 * quick)) * 100;
  let total = 36491 * Math.exp(.157 * quick);
  // Keep every original point on the curve. Where both watches agree by half a per cent,
  // a quicker car sets a ceiling, a slower one a floor. This holds for the complete bill too.
  for (const [s, f, p, d] of scale) {
    const bound = sold < .995 * s && full < .995 * f ? Math.max : s < .995 * sold && f < .995 * full ? Math.min : null;
    if (bound) { price = bound(price, p); total = bound(total, p + fixed + parts * d); }
    if (Math.abs(sold - s) < .005 && Math.abs(full - f) < .0005) { price = p; total = p + fixed + parts * d; break; }
  }
  // Stop extrapolating at the cheapest ordinary car and the cheapest parts.
  // Only the starter is sold below that. Even a very slow car has to be built.
  price = Math.max(600, price);
  const [ask, dear] = except[id] ?? [price, Math.max(.3, Math.round((total - price - fixed) / parts * 100) / 100)];
  return { price: ask, dear, sold, full };
}

if (import.meta.main) {
  const readings: Record<string, Reading> = (await import(resolve('src/shared/privateer/gains.ts'))).GAINS;
  const id = process.argv[2];
  if (id !== 'all' && !Object.hasOwn(readings, id)) {
    console.error('Use bun tools/price.ts <car> from the checkout, after bun tools/privateer.ts --gains <car>.');
    process.exit(1);
  }
  for (const car of id === 'all' ? Object.keys(readings) : [id]) {
    const { price, dear } = priceOf(car, readings[car]);
    console.log(`${id === 'all' ? car.padEnd(12) : ''}price: ${price}, dear: ${dear}`);
  }
}
