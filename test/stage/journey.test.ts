import { expect, test } from 'bun:test';
import { CIRCUITS, DUST, OPEN, RANDOM, type RoadData } from '../../src/contracts.ts';
import { Rescue, arrived, room } from '../../src/game/rescue.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';
import { ALLEYS } from '../../src/stage/place/medina-map.ts';
import { STOCK } from '../../src/shared/market.ts';
import { hillHeight } from '../../src/stage/land.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { checkNotes, checkRoad, checkTiles } from './checks.ts';

/** The stages of Dust Run that are roads between things: the château, the pass, the harbour, the gorge and the mud city. One can hardly leave them, so what counts is that nothing stands in the way */
const WANTED: Record<string, { /** no bend is tighter, metres */ tight: number; /** the height it begins and ends at */ from: [number, number]; to: [number, number]; ways: number }> = {
  'chateau-1': { tight: 30, from: [40, 44], to: [46, 50], ways: 1 }, 'pass-1': { tight: 9, from: [60, 64], to: [121, 127], ways: 1 }, 'ferry-1': { tight: 11, from: [120, 126], to: [3.8, 4.6], ways: 1 }, 'gorge-1': { tight: 47, from: [4, 5.4], to: [122, 126], ways: 2 }, 'medina-1': { tight: 10, from: [18, 22], to: [25, 29], ways: 1 },
};
for (const [id, want] of Object.entries(WANTED)) {
  const spec = stageById(id)!, stage = await generateStage(spec), ground = createGround(stage), road = stage.road, ways: RoadData[] = stage.joker ? [road, stage.joker] : [road];
  test(`${id}: a good road, as long and as high as it should be`, () => {
    for (const list of [OPEN, RANDOM, CIRCUITS]) expect(list).not.toContain(spec.place); expect(DUST).toContain(spec.place); expect(checkRoad(makePlan(spec))).toEqual([]); expect(checkTiles(stage)).toEqual([]); expect(checkNotes(stage)).toEqual([]); expect(ways.length).toBe(want.ways);
    let most = 0; for (const r of ways) for (let i = 0; i < r.count; i++) most = Math.max(most, Math.abs(r.k[i]!)); expect(1 / most).toBeGreaterThan(want.tight); const at = (s: number) => road.y[Math.round(s - road.s0)]!; expect(at(0)).toBeWithin(...want.from); expect(at(road.length)).toBeWithin(...want.to);
  });
  if (id === 'medina-1') test('the traders keep out of the short alleys', () => {
    const wares = stage.props.filter(p => p.type.startsWith('market:'));
    expect(new Set(wares.map(p => p.type.slice(7)))).toEqual(new Set(Object.keys(STOCK)));
    for (const p of wares) expect(ALLEYS.some(([a, b]) => a <= p.s && p.s <= b)).toBe(false);
  });
  test(`${id}: the way is clear even of things that give way`, () => {
    const { circles, segments } = stage.colliders, bad: string[] = []; for (const r of ways) for (let s = 0; s < road.length + 60; s++) {
      const i = Math.round(s - r.s0), x = r.x[i]!, z = r.z[i]!, half = Math.max(id === 'medina-1' ? 4 : 0, Math.min(r.halfL[i]!, r.halfR[i]!) + 0.2), y = r.y[i]!, away = (ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / Math.max(1e-6, dx * dx + dz * dz))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
      for (let q = 0; q < circles.length; q += 5) if (circles[q + 3]! > y + 0.2 && Math.hypot(circles[q]! - x, circles[q + 1]! - z) - circles[q + 2]! < half) bad.push(`round thing at ${s} m`);
      for (let q = 0; q < segments.length; q += 7) if (segments[q + 5]! > y + 0.2 && away(segments[q]!, segments[q + 1]!, segments[q + 2]!, segments[q + 3]!) - segments[q + 4]! < half) bad.push(`wall at ${s} m`);
    } expect([...new Set(bad)].slice(0, 12)).toEqual([]);
  });
  test(`${id}: with every kind of help one arrives and is never fetched back, on every way`, () => {
    for (const line of ways) for (const level of line === road ? ['light', 'medium', 'full'] as const : ['medium'] as const) {
      const v = createVehicle(stage, ground), c = v.state, bot = createBot({ ...stage, road: line }, 0.85), rescue = new Rescue(); v.setAids(LEVELS[level]); v.place(0); let t = 0, wide = 0;
      while (!arrived(road, c) && t < 500) { const i = Math.max(0, Math.min(line.count - 1, Math.round(c.s - road.s0))), own = { ...c }; if (line !== road && !c.joker) { const psi = line.psi[i]!; own.d = (c.pos[0] - line.x[i]!) * Math.cos(psi) - (c.pos[2] - line.z[i]!) * Math.sin(psi); }
        const k = bot.control(own, 1 / 120); v.step(1 / 120, k, []); t += 1 / 120; if (Math.abs(c.d) > room(line, i, c.d)) wide++; expect(rescue.step(c, k, road.wide ? c.joker ? line : road : road, ground, 1 / 120)).toBe('no'); }
      console.log(`${id}, ${line === road ? 'track' : 'rough way'}, ${level} help: ${t.toFixed(1)} s`); expect(t).toBeLessThan(420); expect(wide / 120).toBeLessThan(12);
    }
  }, 240000);
}

test('the land of a drawn stage is exact as far as one can stray: further out it goes over to coarse squares, with a step', () => {
  for (const place of DUST) { const { land, track: { road } } = makePlan(stageById(`${place}-1`)!); expect(land.exact).toBeDefined(); let out = 0;
    for (let i = 0; i < road.count; i++) if (!land.near.covers(Math.abs(road.x[i]!) + 200, Math.abs(road.z[i]!) + 200, 8)) out++; expect([place, out]).toEqual([place, 0]); expect(hillHeight(land, road.x[0]!, road.z[0]!)).toBe(land.exact!(road.x[0]!, road.z[0]!)); }
});
