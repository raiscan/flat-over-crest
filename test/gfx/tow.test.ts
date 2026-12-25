import { expect, test } from 'bun:test';
import { CAR_SPEC, type GroundHit, type Vec3 } from '../../src/contracts.ts';
import { PIECE, PIECES, Tow } from '../../src/gfx/tow.ts';
import { ROADS } from '../../src/shared/career.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';

const HOOK = CAR_SPEC.bull.hook!, turn = (q: readonly number[], v: readonly number[]): Vec3 => { const [x, y, z, w] = q as [number, number, number, number], t = [2 * (y * v[2]! - z * v[1]!), 2 * (z * v[0]! - x * v[2]!), 2 * (x * v[1]! - y * v[0]!)]; return [v[0]! + w * t[0]! + y * t[2]! - z * t[1]!, v[1]! + w * t[1]! + z * t[0]! - x * t[2]!, v[2]! + w * t[2]! + x * t[1]! - y * t[0]!]; };
/** corners of the horse from its origin: both rockers, muzzle, ears, rump */
const CORNERS: Vec3[] = [[-0.17, -0.4, 0], [0.17, -0.4, 0], [0, 0.36, -0.58], [0, 0.61, -0.36], [0, 0.2, 0.42]];

/** the tractor in the hands of the bot, picture by picture, and what hangs behind it */
async function drive(id: string, seconds: number, hz: number, skill = 0.9, each: (p: { up: number; low: number; far: number; inside: number; speed: number; knock: number }) => void = () => {}) {
  const spec = ROADS.find(r => r.id === `random-career-${id}`)!, stage = await generateStage(spec), ground = createGround(stage), car = createVehicle(stage, ground, 'bull'), bot = createBot(stage, skill, 'bull'), tow = new Tow(HOOK), dt = 1 / hz, hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  car.place(0); let t = 0; for (; t < seconds && car.state.s < spec.length + 40; t += dt) {
    for (let k = 0; k < Math.round(120 / hz); k++) car.step(1 / 120, bot.control(car.state, 1 / 120), []);
    tow.update(car.state, ground, dt); const [horse, ...rope] = tow.poses(false), c = car.state; expect(rope.length).toBe(PIECES);
    for (const p of [horse!, ...rope]) for (const x of [...p.q, ...p.at]) expect(Number.isFinite(x)).toBe(true);
    let low = 9, inside = 0; for (const corner of CORNERS) { const v = turn(horse!.q, corner), own: Vec3 = [horse!.at[0] + v[0], horse!.at[1] + v[1], horse!.at[2] + v[2]], w = turn(c.quat, own), x = c.pos[0] + w[0], z = c.pos[2] + w[2]; ground.sample(x, z, hit); low = Math.min(low, c.pos[1] + w[1] - hit.y); if (own[1] < 1.2) inside = Math.max(inside, Math.min(0.95 - Math.abs(own[0]), 1.7 - own[2], own[2] + 1.6)); }
    const ring = turn(horse!.q, [0, 0.1, -0.44]), far = Math.hypot(...[0, 1, 2].map(k => horse!.at[k]! + ring[k]! - HOOK[k]!)); const up = turn(c.quat, turn(horse!.q, [0, 1, 0]))[1]; each({ up, low, far, inside, speed: c.speed, knock: tow.marks.knock });
  }
  return { tow, seconds: t };
}

test('the horse stays on its rope, above the ground and out of the tractor, on every kind of road and at every frame rate', async () => {
  for (const [id, hz] of [['lr2', 60], ['c4', 60], ['i3', 30], ['w2', 120], ['c2', 20]] as const) {
    let far = 0, low = 9, inside = 0, over = 0, n = 0, turns = 0, was = true; await drive(id, 35, hz, 0.9, p => { n++; far = Math.max(far, p.far); low = Math.min(low, p.low); inside = Math.max(inside, p.inside); if (p.up < 0.3) over++; const on = p.up > 0.3; if (on !== was && !on) turns++; was = on; });
    console.log(id, hz, 'rope', far.toFixed(2), 'lowest', low.toFixed(2), 'inside', inside.toFixed(2), 'on its back', (over / n * 100).toFixed(0) + ' %', 'turned over', turns);
    expect(far).toBeLessThan(PIECES * PIECE * 1.12); expect(low).toBeGreaterThan(-0.4); expect(inside).toBeLessThan(0.3); expect(over / n).toBeLessThan(0.6);
  }
}, 60_000);
test('it stands behind the car after a reset, and beside the rope in the garage', async () => {
  const { tow } = await drive('lr2', 6, 60); tow.reset(); const parked = tow.poses(false); expect(parked).toBe(tow.poses(true)); expect(parked.length).toBe(PIECES + 1); expect(parked[0]!.at[1]).toBeCloseTo(0.4, 5);
  for (let i = 1; i < parked.length; i++) { const { q, at } = parked[i]!, end = turn(q, [0, 0, PIECE]); expect(at[1] + end[1]).toBeGreaterThan(-0.01); if (i < PIECES) expect(Math.hypot(...[0, 1, 2].map(k => at[k]! + end[k]! - parked[i + 1]!.at[k]!))).toBeLessThan(0.03); }
}, 60_000);
