/** The crossbar of the dealers and the tuning shop, pressed without a browser; and every car somebody can buy has a maker with a home. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open } from './page.ts';
import { ALL_CARS, CAR_SPEC, CIRCUITS, OPEN, isTruck } from '../../src/contracts.ts';
import { MAKERS, carsOf, makerOf } from '../../src/shared/privateer/makers.ts';
import { LANDS, landOf } from '../../src/shared/privateer/world.ts';
import { Crossbar, type Shelf } from '../../src/ui/crossbar.ts';

beforeAll(open); afterAll(close);
const shelves = (n = 3): Shelf[] => ['a', 'b', 'c'].map(id => ({ id, name: id, ...(id === 'b' ? { from: 'b2' } : {}), tiles: Array.from({ length: n }, (_, i) => ({ id: id + i, name: id + i })) }));
function bar() { const heard: string[] = [], ok: string[] = [], b = new Crossbar({ host: { sound: () => {} } } as never, { focus: (s, t) => { heard.push(s.id + ':' + (t?.id ?? '-')); }, ok: (_, t) => { ok.push(t.id); } }); b.set(shelves()); return { b, heard, ok }; }

test('up and down change the shelf, left and right the thing on it, and every shelf remembers where one was', () => {
  const { b, heard, ok } = bar(); expect(b.tile!.id).toBe('a0'); b.nav('right'); b.nav('down'); expect(b.tile!.id).toBe('b2'); b.nav('left'); expect(b.tile!.id).toBe('b1'); b.nav('up'); expect(b.tile!.id).toBe('a1'); b.nav('up'); expect(b.shelf!.id).toBe('c'); b.nav('down'); expect(b.shelf!.id).toBe('a');
  b.nav('ok'); expect(ok).toEqual(['a1']); expect(heard.at(-1)).toBe('a:a1'); expect(b.nav('back')).toBe(false); expect(b.nav('tabL')).toBe(false);
});
test('at the ends of a shelf nothing happens, and an empty one harms nobody', () => {
  const { b } = bar(); b.nav('left'); expect(b.tile!.id).toBe('a0'); for (let i = 0; i < 9; i++) b.nav('right'); expect(b.tile!.id).toBe('a2'); b.set([{ id: 'x', name: 'x', tiles: [] }]); expect(b.tile).toBeUndefined(); for (const k of ['up', 'down', 'left', 'right', 'ok'] as const) expect(b.nav(k)).toBe(true); b.set([]); for (const k of ['up', 'down', 'left', 'right', 'ok'] as const) b.nav(k); expect(b.shelf).toBeUndefined();
});
test('new things on the shelves: whoever was somewhere is still there, and a click does what the keys do', () => {
  const { b, ok } = bar(); b.go('c', 'c1'); b.set(shelves()); expect(b.tile!.id).toBe('c1'); b.set(shelves(1)); expect(b.tile!.id).toBe('c0'); b.set(shelves()); const el = b.el as unknown as import('./page.ts').El;
  el.querySelectorAll('.cross-row')[0]!.click(); expect(b.shelf!.id).toBe('a'); el.querySelectorAll('.cross-tile')[2]!.click(); expect(b.tile!.id).toBe('a2'); expect(ok).toEqual([]); el.querySelectorAll('.cross-tile')[2]!.click(); expect(ok).toEqual(['a2']);
});
test('the shed, the trucks and the motorbikes stay off the dealers’ shelves, every car for sale has a home and every place lies in a land', () => {
  const sold = new Set<string>(MAKERS.flatMap(carsOf));
  for (const id of ALL_CARS) {
    if (CAR_SPEC[id].shed || CAR_SPEC[id].bike || isTruck(id)) expect(sold.has(id)).toBe(false); // some share a maker with the cars for sale
    else if (CAR_SPEC[id].fan) expect(makerOf(id)).toBeUndefined();
    else expect(LANDS).toContain(makerOf(id)!.home);
  }
  for (const m of MAKERS) expect(carsOf(m).length).toBeGreaterThan(0);
  expect(new Set(MAKERS.map(m => m.name)).size).toBe(MAKERS.length); for (const p of [...OPEN, ...CIRCUITS]) expect(LANDS).toContain(landOf(p));
});

test('a withdrawn tile gives way to the suggested one, and resizing the strip need not leave it off screen', () => {
  const { b, heard } = bar(); b.go('b', 'b1');
  const changed = shelves(); changed[1]!.tiles = changed[1]!.tiles.filter(t => t.id !== 'b1');
  b.set(changed); expect(heard.at(-1)).toBe('b:b2');
  const strip = b.el.querySelector<HTMLElement>('.cross-tiles')!, tiles = strip.querySelectorAll<HTMLElement>('.cross-tile');
  strip.scrollLeft = 0; Object.defineProperty(strip, 'clientWidth', { value: 150 });
  Object.defineProperty(tiles[0], 'offsetLeft', { value: 0 }); Object.defineProperty(tiles[1], 'offsetLeft', { value: 110 });
  b.nav('left'); expect(strip.scrollLeft).toBe(0); b.nav('right');
  expect(strip.scrollLeft).toBeGreaterThanOrEqual(60); expect(strip.scrollLeft).toBeLessThanOrEqual(110);
  expect(tiles[1].getAttribute('aria-pressed')).toBe('true'); expect(tiles[0].getAttribute('aria-pressed')).toBe('false');
});
test('a plain wheel scrolls along a long shelf without pressing anything or taking over a pinch', () => {
  const { b, ok } = bar(); const strip = (b.el as unknown as import('./page.ts').El).querySelector('.cross-tiles')!;
  Object.assign(strip, { scrollLeft: 0, scrollWidth: 3000 }); strip.fire('wheel', { deltaY: 70 }); strip.fire('wheel', { deltaY: 30, ctrlKey: true });
  expect((strip as unknown as HTMLElement).scrollLeft).toBe(70); expect(b.tile!.id).toBe('a0'); expect(ok).toEqual([]);
});
