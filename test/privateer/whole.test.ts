/** A whole rally in every class, from the entry to the last receipt, on its real roads and over the line: the computer drives, as fast as this machine can reckon. Growing the roads takes the time, so it is two classes on an ordinary day; WHOLE=l,c,n,i,w for all of them, before anything is published. */
import { expect, test } from 'bun:test';
import { suits } from '../../src/shared/fit.ts';
import { LEVELS } from '../../src/shared/career.ts';
import { CLASSES, checks } from '../../src/shared/privateer/events.ts';
import { fitOf, ill } from '../../src/shared/privateer/motor.ts';
import { REF } from '../../src/shared/privateer/pace.ts';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { elsewhere, errors, game, host, kept, key, play, playHere, press, results, root, screen, text, until } from './play.ts';

playHere();

/** a car for each class, as somebody might bring it; the electric one abroad */
const safe = { guard: 1, cage: 1, harness: 1, extinguisher: 1 }, BRING: Record<string, { id: string; year: number; parts: Record<string, number> }> = {
  l: { id: 'pip', year: 1983, parts: {} }, c: { id: 'vesper', year: 1994, parts: { guard: 1, tyres: 1 } }, n: { id: 'vesper', year: 1994, parts: { ...safe, engine: 1, tyres: 2, suspension: 1 } }, i: { id: 'twostep', year: 2022, parts: { ...safe, engine: 1, tyres: 2, suspension: 2, brakes: 1 } }, w: { id: 'vesper', year: 1994, parts: { ...FULL } },
};
const some = (process.env.WHOLE ?? 'l,i').split(',');

for (const [i, cls] of CLASSES.entries()) test.skipIf(!some.includes(cls.id))(`${cls.name}: pays, drives every road to the line, and gets a receipt that adds up`, async () => {
  const level = LEVELS[i]!, { roads } = level.rally, { id, year, parts } = BRING[cls.id]!, paint = { primary: '#a3342b', secondary: '#a3342b', accent: '#a3342b' };
  kept.set('foc.v1.privateer', JSON.stringify({ on: true, begun: true, seed: 77, week: 9, money: 30000, motors: [{ id, year, parts, miles: 60000, paint, ills: {}, known: [], paid: 900, side: 1 }], chosen: 0, done: LEVELS.slice(0, i + 1).flatMap(l => l.tests.map(t => t.id)), signed: Object.fromEntries(CLASSES.slice(0, i).map(c => [c.id, 2])) }));
  elsewhere(); const { book } = host.privateer; press('Career'); expect(book.open).toBe(i + 1); expect(checks(cls, book.motor!).filter(c => !c.ok)).toEqual([]); while (book.bar('rally', level.rally.id) === 'date') book.week++;
  const { week } = book, prizes = book.prizes('rally', level.rally.id), car = book.motor!, forRoad = (n: number) => fitOf({ parts:car.parts, fit:{ ...car.fit, ...suits(roads[n]!, car.id, true) } });
  const settings = ['tyres','springs','gears'] as const;
  book.setup(car,forRoad(0));
  expect(book.enter('rally', level.rally.id)).toBeTruthy(); play.real = true; let all = 0;
  for (const [n, spec] of roads.entries()) {
    host.privateer.drive(); await until(() => screen() === 'drive', 60); expect(game.state.length / spec.length).toBeWithin(0.9, 1.1); game.drive('bot'); game.skipCountdown(); if (game.state.phase === 'countdown') game.skipCountdown(); play.fast = true; await until(() => screen() === 'results', 100); play.fast = false;
    const { time, privateer: x } = results.at(-1)!, mine = x!.rally!.rows.find(r => r.who < 0)!; all += time; expect(time / REF[spec.id]![i]!).toBeWithin(0.85, 1.15); expect(mine.time).toBeCloseTo(all, 1); expect([x!.rally!.road, x!.rally!.over]).toEqual([n, n === roads.length - 1]); expect(book.marks[spec.id]!.time).toBeCloseTo(time, 1);
    if (n < roads.length - 1) {
      press('To the service park'); expect(text()).toContain('Out to');
      const want = forRoad(n+1);
      if (settings.some(k => fitOf(car)[k] !== want[k])) {
        const rows = root.querySelectorAll('.pv-row'), change = rows.find(row => row.textContent.startsWith('Set-up'));
        expect(change).toBeDefined();
        for (let j = 0; j < rows.length && !change!.classList.contains('is-focus'); j++) key('down');
        key('ok');
        for (const k of settings) {
          if (fitOf(car)[k] !== want[k]) { key('ok','ok'); expect(fitOf(car)[k]).toBe(want[k]); }
          if (k !== 'gears') key('down');
        }
        expect(book.late).toBe(0); key('back');
      }
    }
  }
  expect(all / roads.reduce((sum, spec) => sum + REF[spec.id]![i]!, 0)).toBeWithin(0.85, 1.15);
  const { prize, purist, patron, place } = results.at(-1)!.privateer!.rally!; expect(place).toBeLessThan(6); expect(prize).toBe(prizes[place - 1]!); expect(text()).toContain('In the tin'); expect(text()).toContain(`\u00a3${(30000 - cls.entry + prize + purist + patron).toLocaleString('en-GB')}`);
  expect([book.week, book.event, book.money]).toEqual([week + 1, null, 30000 - cls.entry + prize + purist + patron]); expect(book.signatures(cls)).toBe(1); expect(book.motor!.miles).toBeGreaterThan(60000); expect(ill(book.motor!, 'tyres')).toBeGreaterThan(0); expect(errors).toEqual([]); press('Home'); expect(screen()).toBe('privateer');
}, 90000 * LEVELS[i]!.rally.roads.length); // for every road, or a computer with few cores does not get four of them grown and driven in time
