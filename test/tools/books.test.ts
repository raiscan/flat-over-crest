import { expect, test } from 'bun:test';
import { makePack, openPack } from '../../src/shared/letters.ts';
import { CIRCUITS, CO_DRIVERS, PLACES } from '../../src/contracts.ts';
import { arrange, tour, wardrobe } from '../../tools/books.ts';

test('all the shapes and colours of a reader come in one of four extra packs', () => {
  const books = new Set<string>();
  for (const id of CO_DRIVERS.slice(1)) {
    const base = 'onesies/' + id, pack = wardrobe(base + '.json'); books.add(pack);
    for (const lod of ['', '_lod1', '_lod2']) expect(wardrobe(base + lod + '.glb')).toBe(pack);
  }
  expect(books.size).toBe(4);
  expect(() => wardrobe('onesies/rory.glb')).toThrow();
  expect(() => wardrobe('onesies/grandad.glb')).toThrow();
});

test('a further land brings no further recording for every co-driver', () => {
  const lands = PLACES.filter(p => !CIRCUITS.includes(p));
  expect([...new Set(lands.map(tour))]).toEqual(['1', '2', '3']);
  // Whether a new one goes behind the last land or behind the circuits, it joins the third.
  for (const p of PLACES.slice(12)) expect(tour(p)).toBe('3');
});

function car(bytes: number) {
  const body = 'car/a/model.txt', full = 'car/a/full.txt', shape = 'car/a/car.glb', proxy = 'car/a/car_proxy.glb';
  const packs = { [body]: { [proxy]: new Uint8Array(50e3) }, [full]: { [shape]: new Uint8Array(bytes) } };
  const where = { [proxy]: body, [shape]: full };
  const seats = arrange(packs, where, new Map([
    ['car/a/tex/paint.webp', body], ['car/a/tex/dash.webp', body],
    ['car/a/tex/seat_nrm.webp', full], ['car/a/tex/door_nrm.webp', full],
    ['car/a/tex/interior_col.webp', 'car/shared-1.txt'], ['car/a/tex/materials.json', body],
  ]), () => new Uint8Array(20e3));
  return { packs, seats, where, body, full, proxy, shape } as const;
}

test('both shapes of a small car come in one text and all its own maps in one book', () => {
  const { packs, seats, where, body, proxy, shape } = car(250e3);
  expect(Object.keys(packs)).toEqual([body]);
  expect(where[shape]).toBe(where[proxy]);
  const packed = openPack(new TextEncoder().encode(makePack(packs[body])).buffer);
  expect(packed.list[shape][2]).toBe(250e3); expect(packed.list[proxy][2]).toBe(50e3);
  expect([...new Set(seats.values())]).toEqual(['car/a/model.book.webp', 'car/shared-1.book.webp', body]);
  expect(seats.get('car/a/tex/interior_col.webp')).toBe('car/shared-1.book.webp');
});

test('a car over the limit in letters still loads its fine detail separately', () => {
  const { packs, seats, where, body, full, proxy, shape } = car(300e3);
  expect(Object.keys(packs)).toEqual([body, full]);
  expect(where[shape]).toBe(full); expect(where[proxy]).toBe(body);
  expect(seats.get('car/a/tex/seat_nrm.webp')).toBe('car/a/full.book.webp');
  expect(seats.get('car/a/tex/paint.webp')).toBe('car/a/model.book.webp');
  expect(seats.has('car/a/tex/interior_col.webp')).toBe(false);
});

test('one loose map and an extra cabin map still fit with the little car', () => {
  const body = 'car/b/model.txt', full = 'car/b/full.txt', cabin = 'car/b/tex/seat_col.webp', trim = 'car/b/tex/trim.jpg', light = 'car/b/tex/lamp.webp';
  const packs = { [body]: { 'car/b/car_proxy.glb': new Uint8Array(800) }, [full]: { 'car/b/car.glb': new Uint8Array(16e3) } };
  const seats = arrange(packs, {}, new Map([[cabin, body], [light, body], [trim, full]]), () => new Uint8Array(55e3));
  expect(seats.get(cabin)).toBe('car/b/model.book.webp'); expect(seats.get(light)).toBe(seats.get(cabin));
  expect(seats.get(trim)).toBe(body);
});
