import { expect, test } from 'bun:test';
import { Privateer } from '../../src/game/privateer.ts';
import { forSale } from '../../src/shared/privateer/cars.ts';
import { MAKERS, carsOf } from '../../src/shared/privateer/makers.ts';
import { printPaper } from '../../src/shared/privateer/paper.ts';

const KEY = 'foc.v1.privateer';
function saved(data: object) {
  let text = JSON.stringify({ on: true, begun: true, seed: 7, week: 3, money: 20000, ...data });
  const open = () => new Privateer(() => ({ getItem: k => k === KEY ? text : null, setItem: (k, v) => { expect(k).toBe(KEY); text = v; } }));
  return { open, book: open() };
}

test('an old reader keeps the very car that was inspected, sold or bid for in each column', () => {
  const { book, open } = saved({ reach: 20000, ads: [{}, { gone: 'sold' }, { seen: true }, { firm: true, ask: 3900 }, {}],
    motors: [{ id: 'pip', year: 1984, parts: { brakes: 1 }, since: 2 }], done: ['l1'], won: { l: 1 } });
  book.save();
  for (const p of [book, open()]) {
    expect(p.ads.slice(0, 5).map(a => a.motor.id)).toEqual(['twostep', 'pip', 'fubuki', 'citizen', 'pip']);
    expect(p.ads[1].gone).toBe('sold'); expect(p.ads[2].seen).toBe(true); expect(p.ads[3].ask).toBe(3900);
    expect(p.motor?.parts.brakes).toBe(1); expect(p.has('l1')).toBe(true); expect(p.won.l).toBe(1); expect([p.week, p.money]).toEqual([3, 20000]);
  }
});
test('every car in the window can turn up in a private sale, and belongs to just one maker', () => {
  const all = forSale().sort(), ads = new Set<string>();
  for (let w = 1; w <= 600; w++) for (const a of printPaper(7, w, 80000)) ads.add(a.motor.id);
  expect([...ads].sort()).toEqual(all); expect(MAKERS.flatMap(carsOf).sort()).toEqual(all);
});
