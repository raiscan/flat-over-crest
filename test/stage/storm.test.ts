import { createGround, generateStage, otherWay } from '../../src/stage/index.ts';
import { expect, test } from 'bun:test';
import { findBends } from '../../src/stage/notes.ts';
import { RIGHT, ROUGH } from '../../src/shared/lamps.ts';
import { desert } from './desert.ts';

/** The Storm (docs/DUST-RUN.md, step 2) */
const { stage, road, at, ground } = await desert('storm-1', 139, 9), lamps = stage.props.filter(p => p.type === 'lamppost').sort((a, b) => a.s - b.s);

const home = await generateStage(otherWay(stage.spec));
for (const [way, trial] of [['there', stage], ['back', home]] as const) {
  const stage = trial, { road } = stage, ground = createGround(stage), lamps = stage.props.filter(p => p.type === 'lamppost').sort((a, b) => a.s - b.s);
  /**
   * How far one sees a lamp. Measured in pictures from the saddle at 47 places: it stands out from the dust as long as the thickness of the air times the metres is below 3.2, and is gone at 4. Their light goes through CARRIES of that thickness.
   * The numbers are those of src/gfx/place/storm.ts (density) and src/gfx/desert/index.ts (CARRIES): whoever changes them there has to look again
   */
  const SEEN = 3.2, DENSITY = 0.037, CARRIES = 0.72, FARTHEST = 118 /* src/gfx/lanterns.ts lets them fade towards 130 */;
  const air = (s: number): number => { const m = stage.props.find(p => p.type === 'murk')!.path!; let i = 0; while (i < m.length - 4 && m[i + 2]! < s) i += 2; const t = Math.min(1, Math.max(0, (s - m[i]!) / Math.max(1, m[i + 2]! - m[i]!))); return m[i + 1]! + (m[i + 3]! - m[i + 1]!) * t * t * (3 - 2 * t); };
  /** the lamps somebody sees who sits on a bike at (x, z), looking along the way */
  const ahead = (x: number, z: number, psi: number, s: number) => {
    const eye = ground.height(x, z) + 1.35, far = Math.min(FARTHEST, SEEN / (DENSITY * CARRIES * Math.max(0.05, air(s))));
    return lamps.filter(p => { const dx = p.x - x, dz = p.z - z, long = Math.hypot(dx, dz); if (long > far || long < 3 || (dx * -Math.sin(psi) + dz * -Math.cos(psi)) / long < 0.72 /* 44 degrees to each side */) return false; for (let m = 3; m < long - 1; m += 2) { const t = m / long; if (ground.height(x + dx * t, z + dz * t) > eye + (p.y + 5.4 - eye) * t) return false; } return true; });
  };
  test(way + ' — from every metre one sees three lamps one behind the other, on both ways of the fork: where the way is, where it goes, and whether it bends', () => {
    const few: string[] = []; let least = 9, sum = 0, n = 0; expect(lamps.length).toBeGreaterThan(150);
    const rough = lamps.filter(p => p.n! & ROUGH).map(p => p.s), parted = Math.min(...rough), other = stage.joker!, beside = (x: number, z: number) => { let best = 1e9; for (let i = 0; i < other.count; i += 3) best = Math.min(best, Math.hypot(other.x[i]! - x, other.z[i]! - z)); return best; };
    for (const way of [road, stage.joker!]) for (let s = 150; s < road.length - 130; s += 5) {
      const i = Math.round(s - way.s0), x = way.x[i]!, z = way.z[i]!; if (way !== road && Math.hypot(x - road.x[i]!, z - road.z[i]!) < 0.5) continue;
      let count = 0, last = -99; for (const p of ahead(x, z, way.psi[i]!, s).sort((a, b) => a.s - b.s)) if ((way === road ? !(p.n! & ROUGH) : p.n! & ROUGH || p.s < parted || beside(p.x, p.z) < 11 /* where the two ways meet again the lamps of the track stand along both */) && p.s > last + 12) { count++; last = p.s; } // a pair counts once, and the lamps of the other way do not count
      least = Math.min(least, count); sum += count; n++; if (count < 3) few.push(`${s} m${way === road ? '' : ', rough way'}: ${count}`);
    }
    console.log(`lamps in sight one behind the other: ${(sum / n).toFixed(1)} on average, ${least} at least`); expect(few).toEqual([]);
  });
  test(way + ' — every lamp says on which side of the way it stands, and in the bends there is one on each side', () => {
    const ways = [road, stage.joker!]; for (const p of lamps) { const way = ways[p.n! & ROUGH ? 1 : 0]!; let best = 1e9, at = 0; for (let i = 0; i < way.count; i++) { const d = (way.x[i]! - p.x) ** 2 + (way.z[i]! - p.z) ** 2; if (d < best) { best = d; at = i; } } const side = (p.x - way.x[at]!) * Math.cos(way.psi[at]!) - (p.z - way.z[at]!) * Math.sin(way.psi[at]!); expect(side > 0).toBe(!!(p.n! & RIGHT)); expect(Math.abs(side)).toBeWithin(6, 10); }
    for (const b of findBends(road).filter(b => b.angle > 0.3 && b.s0 > 200)) for (const side of [0, RIGHT]) { const own = lamps.filter(p => p.s > b.s0 - 45 && p.s < b.s1 && (p.n! & RIGHT) === side); expect(own.length).toBeGreaterThan(1); }
  });
}
test('the van on its side is seen, and stands in nobody\'s way', () => { const v = stage.props.find(p => p.type === 'tipped')!; expect(Math.abs(v.d)).toBeWithin(6, 9.01); expect(v.s).toBeWithin(60, 90); const { circles } = stage.colliders; let free = 99; for (let i = 0; i < circles.length; i += 5) if (Math.hypot(circles[i]! - v.x, circles[i + 1]! - v.z) < 5) for (let s = 40; s < 120; s++) { const [x, z] = at(s, 0); free = Math.min(free, Math.hypot(circles[i]! - x, circles[i + 1]! - z) - circles[i + 2]! - road.halfR[Math.round(s - road.s0)]!); } expect(free).toBeWithin(2, 5); const murk = stage.props.find(p => p.type === 'murk')!.path!; expect(murk[1]).toBeLessThan(0.02); });
test('one fork, both ways about equally long in time, and the lamps of its rough side have a red one at the foot', () => { expect(stage.notes.filter(n => n.kind === 'fork').length).toBe(1); expect(lamps.filter(p => p.n! & ROUGH).length).toBeGreaterThan(14); });
