import { expect, test } from 'bun:test';
import { height } from '../../src/gfx/atlas/relief.ts';
import { STOP, itinerary } from '../../src/gfx/atlas/ways.ts';
import { Lens, pole } from '../../src/gfx/atlas/visit.ts';
import { View } from '../../src/gfx/frame.ts';
import { CIRCUITS } from '../../src/contracts.ts';
import { STAGES, TRACKS } from '../../src/stage/stages.ts';
import { weekendOf } from '../../src/shared/privateer/calendar.ts';
import { CUPS, region } from '../../src/shared/privateer/events.ts';
import { MAKERS } from '../../src/shared/privateer/makers.ts';
import { GREEN, LANDS, neighbour, sites } from '../../src/shared/privateer/world.ts';

test('from every door to every other, even when the rally and sprint share a flagpole', () => {
  const arrangements = new Set<string>();
  for (let week = 1; week <= 64; week++) for (const place of CUPS.filter(region)) {
    const w = weekendOf(11, week, week % 5 + 1, TRACKS);
    w.sprint.road = STAGES.find(s => s.place === place)!;
    const all = sites(w), flags = all.filter(s => s.flag), key = flags.map(s => s.land).join();
    if (arrangements.has(key)) continue;
    arrangements.add(key);
    expect(all.filter(s => height(s.land, ...s.at) < .09).map(s => [s.id, s.land])).toEqual([]);
    expect(new Set(all.map(s => s.id)).size).toBe(all.length);
    expect(all.filter(s => s.kind === 'dealer').map(s => [s.id, s.land])).toEqual(MAKERS.map(m => [m.name, m.home]));
    expect(all.filter(s => s.kind === 'circuit' || s.flag?.kind === 'cross')).toHaveLength(CIRCUITS.length);
    expect(flags).toHaveLength(1 + Number(!!w.cross) + w.rallies.length);
    expect(flags.find(s => s.id === 'sprint')).toMatchObject({ land: place, flag: { cls: { id: w.sprint.cls.id }, entry: w.sprint.entry } });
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
        for (const s of sites(w).filter(s => s.flag)) {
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
