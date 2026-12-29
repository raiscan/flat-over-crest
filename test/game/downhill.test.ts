import { expect, test } from 'bun:test';
import { DownBook, rosette } from '../../src/game/downhill.ts';

const memory = () => {
  const disk = new Map<string, string>();
  const store = () => ({
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => { disk.set(k, v); },
    removeItem: (k: string) => { disk.delete(k); },
  });
  return { disk, store };
};

test('a win, a quicker second and a shed ride, through two windows', () => {
  const { disk, store } = memory(), a = new DownBook(store), b = new DownBook(store);
  disk.set('foc.v1.climb', 'other heights');
  expect(a.keep('conker', 5, 1, () => null)).toBeFalse();
  a.unlock();
  expect(b.keep('conker', 6.2, 1, () => 'win')).toBeTrue();
  expect(a.keep('conker', 6.1, 2, () => 'fast')).toBeTrue();
  expect(b.keep('conker', 6.3, 5, () => 'slow')).toBeFalse();
  expect(a.keep('puddle', 5.9, 1, () => 'fun')).toBeFalse();
  const again = new DownBook(store);
  expect(again.open).toBeTrue();
  expect(again.fastest).toEqual({ bike: 'conker', time: 6.1, ghost: 'fast' });
  expect(again.place).toBe(1);
  again.reset();
  expect(new DownBook(store).open).toBeFalse();
  expect(disk.get('foc.v1.climb')).toBe('other heights');
});

test('a test drive opens the race for this visit only', () => {
  const { store } = memory(), book = new DownBook(store);
  book.unlock(false);
  expect(book.open).toBeTrue();
  expect(new DownBook(store).open).toBeFalse();
});

test('a place is worth more than the film when space runs short', () => {
  const { disk, store } = memory();
  disk.set('foc.v1.cheese', '{');
  const book = new DownBook(() => ({ ...store(), setItem(k, v) {
    if (v.includes('ghost')) throw Error('full');
    store().setItem(k, v);
  } }));
  expect(book.open).toBeFalse();
  book.unlock();
  expect(book.keep('conker', NaN, 4, () => null)).toBeFalse();
  expect(book.keep('conker', 7.14, 0, () => null)).toBeFalse();
  expect(book.keep('conker', 7.14, 4, () => 'race')).toBeTrue();
  const other = new DownBook(store);
  expect(other.fastest?.time).toBe(7.14); expect(other.fastest?.ghost).toBeUndefined();
  expect(other.place).toBe(4); expect(book.fastest?.ghost).toBe('race');
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(rosette)).toEqual(['gold', 'silver', 'silver', 'silver', 'bronze', 'bronze', 'bronze', 'bronze']);
});
