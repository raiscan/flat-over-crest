/** What cars and prizes are worth in the grown-up career: a car costs what it can do, and a better class pays better by the minute. */
import { expect, test } from 'bun:test';
import { CLASSES } from '../../src/shared/privateer/events.ts';
import { LINES, odd } from '../../src/shared/privateer/cars.ts';
import { GAINS } from '../../src/shared/privateer/gains.ts';
import { GROUPS, partPrice, steps } from '../../src/shared/privateer/parts.ts';
import type { RallyCar } from '../../src/contracts.ts';

const GOLD: RallyCar[] = ['dorata', 'trophee'], FANS: string[] = ['gale', 'peregrine', 'midge'], MIX = [0.5, 0.3, 0.2], mixed = (t: readonly number[]) => MIX.reduce((n, m, k) => n + m * t[k]!, 0);
const cars = (Object.keys(LINES) as RallyCar[]).filter(id => GAINS[id] && !odd(id)).map(id => {
  const { mile, by } = GAINS[id]!, best = mile.map((t, k) => Object.entries(by).reduce((n, [g, all]) => (g === 'tyres' ? n : all!.reduce((q, s) => q * (1 - s[k]! / 1000), n)), t));
  const parts = GROUPS.reduce((n, g) => { for (let s = 1; s <= steps(g); s++) n += partPrice(id, g, s); return n; }, 0);
  return { id, price: LINES[id].price, total: LINES[id].price + parts, sold: mixed(mile), best: mixed(best) };
});

// but for the vans, which are bought by whoever likes vans, the three with fans, which are bought for the wonder of it, and the first Pip, which has to cost next to nothing
test('nobody pays more for a car that is slower as sold and slower with every part', () => {
  for (const a of cars) for (const b of cars) if (!LINES[a.id].humble && !LINES[b.id].diesel && !FANS.includes(b.id) && a.sold < b.sold * 0.995 && a.best < b.best * 0.995) { expect(`${b.id} ${b.price <= a.price * 1.05}`).toBe(`${b.id} true`); expect(`${b.id} in full ${b.total <= a.total * 1.05}`).toBe(`${b.id} in full true`); }
});

test('the golden ones cost by far the most but for the three with fans, and are worth saving for', () => {
  const plain = cars.filter(c => !FANS.includes(c.id)), rest = plain.filter(c => !GOLD.includes(c.id)), gold = cars.filter(c => GOLD.includes(c.id)), dearest = Math.max(...rest.map(c => c.price)), most = Math.max(...rest.map(c => c.total));
  for (const g of gold) { expect(g.price).toBeGreaterThan(dearest * 2.5); expect(g.price).toBeLessThan(dearest * 4); expect(g.total).toBeGreaterThan(most * 1.4); expect(g.total).toBeLessThan(most * 2); }
  const [first] = [...plain].sort((a, b) => a.sold - b.sold), [last] = [...plain].sort((a, b) => a.best - b.best); expect(first!.id).toBe('dorata'); expect(last!.id).toBe('dorata');
  // of the three, the quicker one costs more
  const fans = cars.filter(c => FANS.includes(c.id)).sort((a, b) => b.sold - a.sold), dear = Math.max(...gold.map(g => g.price)); expect(fans.map(f => f.id as string)).toEqual(FANS);
  fans.forEach((f, i) => { expect(f.price).toBeGreaterThan((fans[i - 1]?.price ?? dear * 1.5)); expect(f.price).toBeLessThan(dear * 4); });
});

test('a better class pays better for the same place, after its fee', () => {
  for (let i = 1; i < CLASSES.length; i++) for (const place of [0, 1, 2]) { const a = CLASSES[i - 1]!, b = CLASSES[i]!; expect(b.prizes[place]! - b.entry).toBeGreaterThan((a.prizes[place]! - a.entry) * 1.5); }
});
