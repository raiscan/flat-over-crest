import { expect, test } from 'bun:test';
import { open, close, type El } from './page.ts';
import { Privateer } from '../../src/game/privateer.ts';
import { MapPage } from '../../src/ui/privateer/map.ts';
import { height } from '../../src/gfx/atlas/relief.ts';
import { STOP, itinerary } from '../../src/gfx/atlas/ways.ts';
import { Lens, pole } from '../../src/gfx/atlas/visit.ts';
import { View } from '../../src/gfx/frame.ts';
import { CIRCUITS } from '../../src/contracts.ts';
import { STAGES, TRACKS } from '../../src/stage/stages.ts';
import { weekendOf } from '../../src/shared/privateer/calendar.ts';
import { CLASSES, CUPS, region } from '../../src/shared/privateer/events.ts';
import { MAKERS } from '../../src/shared/privateer/makers.ts';
import { dayIn } from '../../src/shared/privateer/strip.ts';
import { NOSE } from '../../src/shared/nose.ts';
import { GREEN, LANDS, neighbour, sites } from '../../src/shared/privateer/world.ts';

test('from every door to every other, even when the rally and sprint share a flagpole', () => {
  const arrangements = new Set<string>();
  for (const practice of [false, true]) for (let week = 1; week <= 64; week++) for (const place of CUPS.filter(region)) {
    const w = weekendOf(11, week, week % 5 + 1, TRACKS);
    w.sprint.road = place === 'nose' ? NOSE : STAGES.find(s => s.place === place)!;
    const all = sites(w, practice, w.strip && dayIn(CLASSES[week % 5]!, w.strip)), flags = all.filter(s => s.flag), key = practice + flags.map(s => s.land).join();
    if (arrangements.has(key)) continue;
    arrangements.add(key);
    expect(all.filter(s => height(s.land, ...s.at) < .09).map(s => [s.id, s.land])).toEqual([]);
    expect(all.filter(s => s.kind === 'track')).toHaveLength(Number(practice));
    expect(new Set(all.map(s => s.id)).size).toBe(all.length);
    expect(all.filter(s => s.kind === 'dealer').map(s => [s.id, s.land])).toEqual(MAKERS.map(m => [m.name, m.home]));
    expect(all.filter(s => s.kind === 'circuit' || s.flag?.kind === 'cross')).toHaveLength(CIRCUITS.length);
    expect(flags).toHaveLength(1 + Number(!!w.cross) + Number(!!(w.climb ?? w.strip)) + w.rallies.length);
    if (w.strip) expect(flags.find(s => s.id === 'strip')).toMatchObject({ land: 'mainland', flag: { cls: { id: CLASSES[week % 5]!.id }, roads: [w.strip] } });
    expect(flags.find(s => s.id === 'sprint')).toMatchObject({ land: place === 'nose' ? 'col' : place, flag: { cls: { id: w.sprint.cls.id }, entry: w.sprint.entry } });
    expect(new Set(all.map(s => s.land))).toEqual(new Set(LANDS));
    const ways = all.map(s => (['up', 'down', 'left', 'right'] as const).map(d => all.indexOf(neighbour(all, s, d))));
    // Everyone can get home and home can get everywhere. Walking back along an edge need not be the shortest way back.
    for (const homeward of [false, true]) {
      const reached = new Set([all.findIndex(s => s.at === GREEN.club)]);
      for (const i of reached) {
        if (homeward) ways.forEach((edges, j) => { if (edges.includes(i)) reached.add(j); });
        else for (const j of ways[i]!) reached.add(j);
      }
      expect(all.filter((_, i) => !reached.has(i)).map(s => s.id)).toEqual([]);
    }
  }
  expect(arrangements.size).toBeGreaterThan(100);
});

test('a way between every pair of stops, without going round twice or leaving a gap in the wool', () => {
  for (const from of LANDS) for (const to of LANDS) {
    const path = itinerary(from, to);
    expect(path[0]).toBe(STOP[from]); expect(path.at(-1)).toBe(STOP[to]);
    expect(new Set(path).size).toBe(path.length);
    for (let i = 1; i < path.length; i++) expect(Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1])).toBeLessThan(1.8);
  }
});

test('the programme and the edge of the bench leave room for every flag, even with the phone held sideways', () => {
  const lens = new Lens(), view = new View(false);
  for (const [width, height] of [[1280,720],[844,390],[3440,1440]] as const) {
    lens.move(view, { spots: [], near: false, won: [], project() {} }, 1, width, height);
    for (let week = 1; week <= 24; week++) {
      const w = weekendOf(11, week, week % 5 + 1, TRACKS);
      for (const road of STAGES) {
        w.sprint.road = road;
        for (const s of sites(w, false, w.strip && dayIn(CLASSES[0]!, w.strip)).filter(s => s.flag)) {
          const x = lens.X(s.at, pole(s)) * width, y = lens.Y(s.at, pole(s)) * height;
          expect(x).toBeGreaterThan(lens.unit * (lens.compact ? 404 : 564));
          expect(x).toBeLessThan(width - 40 * lens.unit);
          expect(y).toBeGreaterThan(lens.unit * (lens.compact ? 118 : 195));
          expect(y).toBeLessThan(height - 84 * lens.unit);
        }
      }
    }
  }
});

test('both rallies leave the name of the wood in sight', () => {
  open();
  try {
    const text = JSON.stringify({ on: true, begun: true, seed: 7, week: 5, money: 34000, motors: [{ id: 'chaperone' }], signed: { l: 2, c: 2, n: 2, i: 2 } });
    const book = new Privateer(() => ({ getItem: () => text, setItem() {} }));
    const page = new MapPage({ book, changed() {}, ctx: { settings: () => ({ units: 'mph' }), host: { sound() {} } } } as never);
    page.enter(); const lens = new Lens(); lens.move(new View(false), page, 1); page.project(lens);
    const labels = (page.el as unknown as El).querySelectorAll('.pv-tag');
    const y = (name: string) => Number(/px,([.0-9]+)px/.exec(labels.find(e => e.textContent === name)!.style.transform)![1]);
    const tops = ["Santa's Wood", 'Long Rally', 'Club Rally'].map(y).sort((a, b) => a - b);
    expect(Math.min(tops[1]! - tops[0]!, tops[2]! - tops[1]!)).toBeGreaterThan(34);
  } finally { close(); }
});
