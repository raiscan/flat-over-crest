import { expect, test } from 'bun:test';
import { Privateer, readMotor, type Toll } from '../../src/game/privateer.ts';
import { MILE, mileage, recordDrive, travelled } from '../../src/shared/privateer/motor.ts';
import { printPaper } from '../../src/shared/privateer/paper.ts';

test('an old save, a short test, two retirements and a reload after each, all on the same clock', () => {
  let save = JSON.stringify({ on: true, begun: true, seed: 7, week: 8, money: 1000, motors: [{ id: 'pip', miles: 99999 }, { id: 'pip', miles: 81245 }] });
  const store = { getItem: () => save, setItem: (_: string, value: string) => { save = value; } };
  const open = () => new Privateer(() => store);
  const toll: Toll = { metres: 620.25, side: 1, ills: {}, blame: {}, spilt: 0 };
  for (let i = 0; i < 3; i++) {
    const book = open();
    expect(travelled(book.motor!)).toBeCloseTo(99999 * MILE + i * toll.metres, 6);
    expect(book.enter('test', 'l1')).toBeTruthy(); book.drive();
    if (i) book.retire(toll);
    else book.finish({ time: 43, bumps: 0, flicks: 0, jump: 0, speed: 0 }, toll);
  }
  const book = open(), m = book.motor!;
  expect(m.miles).toBe(100000);
  expect(m.partMile).toBeCloseTo(251.406, 6);
  expect(mileage(m)).toBe('100,000.1 miles');
  expect(mileage(m, 'kmh')).toBe('160,934.6 km');
  expect(book.album.pip! * MILE).toBeCloseTo(1860.75);
  expect(mileage(book.motors[1])).toBe('81,245 miles');
});

test('the log book keeps counting after a million miles', () => {
  const m = readMotor({ id: 'cabbage', miles: 1000000 })!;
  recordDrive(m, MILE + 43);
  expect(travelled(readMotor(m)!)).toBeCloseTo(1000001 * MILE + 43, 5);
});

test('a tractor can work without going anywhere, and old clocks cannot smuggle in extra miles', () => {
  const m = readMotor({ id: 'bull', miles: 46290, partMile: -8, running: Infinity })!;
  expect(travelled(m)).toBe(46290 * MILE);
  recordDrive(m, 0, 365);
  const kept = readMotor(JSON.parse(JSON.stringify(m)))!;
  expect(kept.running).toBe(365); expect(travelled(kept)).toBe(travelled(m));
});

test('the last two figures on a used clock belong to that week’s car', () => {
  const ads = printPaper(27, 8, 6000);
  expect(printPaper(27, 8, 6000)).toEqual(ads);
  for (const ad of ads) expect(ad.motor.miles % 10).not.toBe(0);
});
