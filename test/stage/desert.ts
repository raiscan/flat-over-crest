import { expect, test } from 'bun:test';
import { CIRCUITS, DUST, OPEN, RANDOM, Surface, type Ground, type GroundHit, type RoadData, type StageData } from '../../src/contracts.ts';
import { Laps } from '../../src/game/laps.ts';
import { Rescue, arrived, room } from '../../src/game/rescue.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { MEASURED, STAGES, TRACKS, createGround, generateStage, randomStage, stageById } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { checkNotes, checkRoad, checkSizes, checkTiles } from './checks.ts';

/** A jump may be large, but whoever takes it straight lands on four wheels: up to eight metres beside the track, slow and fast, in a light car and in a heavy one */
export function level(stage: StageData, ground: Ground) {
  test('every jump is level from side to side: straight on one takes off and lands on four wheels, eight metres beside the track too', () => {
    const road = stage.road, jumps = stage.notes.filter(n => n.kind === 'jump'), open = { ...stage, colliders: { circles: new Float32Array(0), segments: new Float32Array(0) } }, deg = 180 / Math.PI, bad: string[] = []; let flown = 0; expect(jumps.length).toBeGreaterThanOrEqual(3);
    for (const { apex } of jumps) for (const car of ['pip', 'vesper', 'moonster'] as const) for (const mph of [60, 80, 100]) for (const off of [-8, -4, 0, 4, 8]) {
      const v = createVehicle(open, ground, car), c = v.state; v.setAids(LEVELS.medium); v.place(apex - 60, off, true, mph / 2.237); let up = 0, start = 0, landed = false;
      const roll = () => { const [x, y, z, w] = c.quat; return Math.asin(Math.max(-1, Math.min(1, 2 * (x * y + w * z)))) * deg; }, slope = () => { const [x, y, z, w] = c.quat, a = 1 - 2 * (y * y + z * z), b = 2 * (x * z - w * y), m = Math.hypot(a, b); return Math.atan((ground.height(c.pos[0] + a / m, c.pos[2] + b / m) - ground.height(c.pos[0] - a / m, c.pos[2] - b / m)) / 2) * deg; };
      for (let t = 0; t < 5 && c.s < apex + 80 && !landed; t += 1 / 120) { const i = Math.round(c.s - road.s0), j = i + Math.round(8 + c.speed * 0.6), [x, y, z, w] = c.quat, psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)), want = Math.atan2(-(road.x[j]! + Math.cos(road.psi[j]!) * off - c.pos[0]), -(road.z[j]! - Math.sin(road.psi[j]!) * off - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * 0.12;
        v.step(1 / 120, { steer: Math.max(-1, Math.min(1, -err * 2.4)), throttle: c.speed < mph / 2.237 ? 1 : 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, []);
        if (c.airTime > 0) { if (!up) start = roll(); up += 1 / 120; } else { if (up > 0.12) { landed = true; flown++; const land = roll() - slope(); if (Math.abs(start) > 8 || Math.abs(land) > 8) bad.push(`${apex.toFixed(0)} m, ${car}, ${mph} mph, ${off} m beside: leans ${start.toFixed(0)} when it takes off, ${land.toFixed(0)} when it lands`); } up = 0; } }
      if (c.upsideDown) bad.push(`${apex.toFixed(0)} m, ${car}, ${mph} mph, ${off} m beside: on the roof`);
    } expect(bad).toEqual([]); expect(flown).toBeGreaterThan(jumps.length * 15);
  });
}

/** Sand has no cliffs. The road's cutting once ended at sixty metres wherever it was, and the hills on both sides asked for the middle of the map instead of the track: up to four metres straight up, right across the way of whoever strays */
export function smooth(stage: StageData, ground: Ground) {
  test('the sand has no steps: nowhere more than three quarters of a metre up or down within half a metre', () => {
    const { road } = stage, bad: string[] = [];
    for (let s = 10; s < road.length - 5; s += 3) { const i = Math.round(s - road.s0), c = Math.cos(road.psi[i]!), q = Math.sin(road.psi[i]!); for (let d = -110; d <= 110; d += 2) { if (Math.abs(d) < 9) continue;
      const x = road.x[i]! + c * d, z = road.z[i]! - q * d, y = ground.height(x, z), step = Math.max(Math.abs(ground.height(x + 0.5, z) - y), Math.abs(ground.height(x, z + 0.5) - y)); if (step > 0.75) bad.push(`${step.toFixed(1)} m at ${s} m, ${d} m beside`); } }
    expect(bad.slice(0, 12)).toEqual([]);
  });
}

/** What every stage of open desert has to keep (docs/DUST-RUN.md); each of them has a test file of its own that asks for the rest */
export async function desert(id: string, /** no bend is tighter, metres */ tightest: number, /** as much room there is beside the track, but for thin posts and the arches */ clear: number) {
  const spec = stageById(id)!, stage = await generateStage(spec), ground = createGround(stage), road = stage.road, ways = stage.joker ? [road, stage.joker] : [road], hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  const at = (s: number, d: number, r: RoadData = road): [number, number] => { const i = Math.round(s - r.s0); return [r.x[i]! + Math.cos(r.psi[i]!) * d, r.z[i]! - Math.sin(r.psi[i]!) * d]; };
  test('it belongs to Dust Run and to nothing else', () => {
    expect(DUST).toContain(spec.place); for (const list of [OPEN, RANDOM, CIRCUITS]) expect(list).not.toContain(spec.place); for (const list of [STAGES, TRACKS, MEASURED]) expect(list.some(s => s.place === spec.place)).toBe(false);
    for (let i = 0; i < 300; i++) expect(randomStage('road ' + i).place).not.toBe(spec.place);
  });
  test('the track is a good road, without a bend tighter than a long sweeper', () => {
    expect(checkRoad(makePlan(spec))).toEqual([]); expect(checkTiles(stage)).toEqual([]); expect(checkSizes(stage)).toEqual([]); expect(checkNotes(stage)).toEqual([]); for (const n of stage.notes) expect(n.from).toBe(Math.max(0, n.s - 380)); /* no sign for something a mile away */ for (const r of ways) for (let i = 0; i < r.count; i++) expect(Math.abs(r.k[i]!)).toBeLessThan(1 / tightest); expect(road.lap).toBeUndefined();
  });
  test('the track is clear and firm on every way, and nobody drowns beside it', () => {
    const { circles, segments } = stage.colliders, lies = stage.props.find(p => p.type === 'tipped'), wreck = (x: number, z: number) => !!lies && Math.hypot(x - lies.x, z - lies.z) < 5; // the wreck lies right beside the start, on purpose
    for (const r of ways) for (let s = 0; s < road.length; s++) {
      const [x, z] = at(s, 0, r); expect(ground.sample(x, z, hit).surface).toBe(Surface.Dirt); if (s % 9 === 0) for (let d = -room(r, s - r.s0, -1); d < room(r, s - r.s0, 1); d += 9) { const [u, w] = at(s, d, r); expect(ground.sample(u, w, hit).surface).not.toBe(Surface.DeepWater); }
      for (let i = 0; i < circles.length; i += 5) if (Math.hypot(circles[i]! - x, circles[i + 1]! - z) - circles[i + 2]! < (circles[i + 2]! < 0.2 || wreck(circles[i]!, circles[i + 1]!) || s < 20 || s > road.length - 20 ? 4 : clear)) throw new Error(`something stands ${Math.hypot(circles[i]! - x, circles[i + 1]! - z).toFixed(1)} m from the track at ${s} m`);
      for (let i = 0; i < segments.length; i += 7) expect(Math.min(Math.hypot(segments[i]! - x, segments[i + 1]! - z), Math.hypot(segments[i + 2]! - x, segments[i + 3]! - z))).toBeGreaterThan(s < 20 || s > road.length - 20 || wreck(segments[i]!, segments[i + 1]!) ? 4 : clear);
    }
  });
  test('with every kind of help one arrives, on every way, and is never fetched back; nobody pays for a joker', () => {
    for (const line of ways) for (const level of line === road ? ['light', 'medium', 'strong', 'full'] as const : ['medium'] as const) {
      const v = createVehicle(stage, ground), c = v.state, bot = createBot({ ...stage, road: line }, 0.9), rescue = new Rescue(), laps = new Laps(stage); v.setAids(LEVELS[level]); v.place(0); let t = 0;
      while (!arrived(road, c) && t < 400) { const i = Math.max(0, Math.min(line.count - 1, Math.round(c.s - road.s0))), own = { ...c }; if (line !== road && !c.joker) { const psi = line.psi[i]!; own.d = (c.pos[0] - line.x[i]!) * Math.cos(psi) - (c.pos[2] - line.z[i]!) * Math.sin(psi); }
        const k = bot.control(own, 1 / 120); v.step(1 / 120, k, []); t += 1 / 120; laps.step(c); expect(rescue.step(c, k, c.joker ? line : road, ground, 1 / 120)).toBe('no'); }
      console.log(`${id}, ${line === road ? 'track' : 'rough way'}, ${level} help: ${t.toFixed(1)} s`); expect(t).toBeLessThan(300); expect(laps.penalty).toBe(0);
    }
  }, 240000);
  test('beside the track one is brought home too: the way along the road goes on however far out one drives', () => {
    const far = room(road, 400, 1) - 6, v = createVehicle({ ...stage, colliders: { circles: new Float32Array(0), segments: new Float32Array(0) } }, ground), c = v.state; v.place(300, far, true, 25); let was = c.s;
    for (let n = 0; n < 1200; n++) { const i = Math.round(c.s - road.s0), [a, b, q, w] = c.quat, psi = Math.atan2(2 * (w * b + a * q), 1 - 2 * (a * a + b * b)), want = road.psi[i]! + (c.d - far) * 0.02, err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * 0.12; v.step(1 / 120, { steer: Math.max(-1, Math.min(1, -err * 2.4)), throttle: 0.7, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, []);
      expect(Math.abs(c.s - was)).toBeLessThan(2.2); was = c.s; expect(Math.abs(c.d - ((c.pos[0] - road.x[i]!) * Math.cos(road.psi[i]!) - (c.pos[2] - road.z[i]!) * Math.sin(road.psi[i]!)))).toBeLessThan(3); } expect(c.s).toBeGreaterThan(430);
  });
  level(stage, ground); smooth(stage, ground);
  test('made twice it is the same to the last bit', async () => { const again = await generateStage(spec); expect(again.road).toEqual(road); expect(again.colliders).toEqual(stage.colliders); expect(again.props).toEqual(stage.props); expect(again.terrain.levels.map(l => l.height)).toEqual(stage.terrain.levels.map(l => l.height)); }, 120000);
  return { spec, stage, ground, road, at, hit };
}
