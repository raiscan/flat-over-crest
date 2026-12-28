/**
 * Are the drivers on a circuit good company? Pretended people race them, each with the driving help they would choose: a child who never lets go of "go", a learner, a grown-up, a gamer, and somebody quick, who uses the whole road.
 *   bun tools/circuit.ts [soggy-1] [full:child,medium:grown-up,...] [vesper,citizen] [known|race|alone] [heat]   (known: the others know how quick this driver is, as they do from the second race on; heat: the one lap for the place on the grid)
 * Four races each, in a final with the joker in another lap every time: seconds, how often they had to be put back on the road, and their places. Set TEMPERS in src/game/field.ts by it: everybody should win now and then, and
 * be last seldom. Nobody without any help drives as badly as the gamer here does with it, so "off" may look too hard.
 */
import { createGround, generateStage, stageById } from '../src/stage/index.ts';
import { createBot, createVehicle, referenceTime } from '../src/sim/index.ts';
import { FOES } from '../src/shared/foes.ts';
import { Field, GRID, formOf, temperFor } from '../src/game/field.ts';
import { NEWS } from '../src/game/foe.ts';
import { Laps } from '../src/game/laps.ts';
import { medalTimes } from '../src/game/rules.ts';
import { smoothSteering } from '../src/game/input.ts';
import { Rescue, offLimits } from '../src/game/rescue.ts';
import { LEVELS } from '../src/shared/help.ts';  import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { Rng } from '../src/shared/rng.ts';
import { LATER, type Later } from '../src/stage/places.ts';
import { heatOf } from '../src/stage/circuit.ts';
const [id = 'soggy-1', list = 'full:child,extra:child,strong:child,strong:learner,medium:grown-up,light:grown-up,light:gamer,off:gamer,off:quick', cars = 'vesper', mode = 'known', what] = process.argv.slice(2), spec = stageById(id)!, plan = (LATER[spec.place as keyof typeof LATER] as Later).circuit!, whole = await generateStage(spec), ground = createGround(whole); { const [careful, good, great] = [0.35, 0.75, 1].map(skill => referenceTime(whole, ground, skill)); whole.medals = medalTimes(whole.road.length, careful!, good!, great!); }
const heat = heatOf(whole), MOST = what === 'heat' ? 8 : 4;
const L = whole.road.lap!, DT = 1 / 120, bends = plan.route.features.map(f => ({ s0: f.s0, r: f.radius })), slowOf = (r: number, hold: number) => Math.sqrt(hold * 9.81 * r), HOLD = { child: 9, learner: .42, 'grown-up': .52, gamer: .66, quick: 1 } as const;
const KIND = { child: [0, 99, 0.35, 0.10], learner: [0.4, 30, 0.3, 0.08], 'grown-up': [1, 90, 0.25, 0.06], gamer: [1, 90, 0.18, 0.05], quick: [1, 99, 0, 0] } as const, still = { steer: 0, throttle: 0, brake: .4, handbrake: 0, shiftUp: false, shiftDown: false };
function run(level: keyof typeof LEVELS, who: keyof typeof KIND, car: any, seed: number, race: boolean, form: number | null = null, stage = what === 'heat' ? heat : whole): { home: number; resets: number; place: number; gap: number } {
  const [foresight, reads, late, least] = KIND[who], own = tuningFor(car, TEAM), tuning = who === 'quick' ? { ...own, surfaces: own.surfaces.map(([hold, ...rest]) => [hold! * 1.147, ...rest]) } as typeof own : own, { road } = stage, v = createVehicle(stage, ground, car, tuning), c = v.state, [mid, long] = [road, stage.joker ?? road].map(r => createBot({ ...stage, road: r }, 1, car, tuning)), rescue = new Rescue(), rules = new Laps(stage), rng = new Rng(seed, 77), field = race ? new Field(FOES.slice(1, 5), stage, ground, temperFor({ help: level, aids: LEVELS[level] }, 0, form, what === 'heat')) : null; v.setAids(LEVELS[level]); v.setAutoGears(true); v.place(...GRID[4]! as [number, number]); field?.go(); let steer = 0, t = 0, resets = 0, resetAt = 1, home = 0; const seen: any[] = [], n = Math.round(late / DT), jokerLap = 1 + seed % 4, care = 0.93 + 0.14 * rng.next();
  while (t < 700 && (!home || field?.drivers.some(f => f.time === null) && t < home + 60)) {
    const q = c.s % L, line = stage.joker && (rules.lap === jokerLap && q > plan.plan.joker.from - 40 && q < plan.plan.joker.to + 10 || c.joker) ? stage.joker : road, at = Math.min(road.count - 1, Math.max(0, Math.round(c.s - road.s0))), speed = Math.hypot(c.vel[0], c.vel[2]), [x, y, z, w] = c.quat, psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)), j = Math.min(road.count - 1, at + Math.round(Math.max(9, speed * 0.95)));
    const want = Math.atan2(-(line.x[j]! - c.pos[0]), -(line.z[j]! - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * (late + 0.12) * foresight; let must = 99; if (who !== 'child') for (const b of bends) { const far = (b.s0 - q + L) % L; if (b.r < reads && (far < Math.max(10, (speed * speed - slowOf(b.r, HOLD[who]) ** 2) / (who === 'gamer' ? 11 : 8) + speed * late) || far > L - 45)) must = Math.min(must, slowOf(b.r, HOLD[who]) * care); }
    seen.push({ key: err > least ? -1 : err < -least ? 1 : 0, go: speed < must, brake: speed > must + (who === 'learner' ? 3 : 1.5) }); const act = seen[Math.max(0, seen.length - 1 - n)]; steer = smoothSteering(steer, act.key, c.speed, DT);
    if (field) { field.drivers.forEach((f, i) => v.meet(f.car, f.who.car, NEWS, i)); field.step(DT, c, car); } const k = home ? still : who === 'quick' ? (line === road ? mid! : long!).control(c, DT) : { throttle: act.go ? 1 : 0, brake: act.brake ? 1 : 0, handbrake: 0, steer, shiftUp: false, shiftDown: false }; v.turnOff(LEVELS[level].lane > 0 && rules.due(c)); v.step(DT, k, []); t += DT; rules.step(c); if (!home && c.s >= road.length) home = t + rules.penalty;
    const on = c.joker ? stage.joker! : road, near = c.d >= -on.halfL[at]! && c.d <= on.halfR[at]!; if (near && !c.upsideDown && c.airTime === 0) resetAt = c.s; if (!home && rescue.step(c, k, on, ground, DT, offLimits(stage, c)) !== 'no') { resets++; v.place(resetAt); rescue.clear(); seen.length = 0; steer = 0; }
  }
  return { home, resets, place: field ? field.place(0, home || 1e9) : 0, gap: field ? Math.min(...field.drivers.map(f => f.time ?? 1e9)) - home : 0 };
}
for (const item of list!.split(',')) { const [level, who] = item.split(':') as any, all = cars.split(',').flatMap(car => Array.from({ length: MOST }, (_, i) => i + 1).map(s => run(level, who, car, s, mode !== 'alone', mode === 'known' ? formOf(whole, run(level, who, car, s, false, null, whole).home) : null))), av = (f: (r: any) => number) => all.reduce((a, r) => a + f(r), 0) / all.length; console.log(`${level.padEnd(7)} ${who.padEnd(9)} ${av(r => r.home).toFixed(0).padStart(4)} s, ${(av(r => r.home) / (what === 'heat' ? 1 : 4)).toFixed(1)} a lap, helped ${av(r => r.resets).toFixed(1)}x${mode !== 'alone' ? ` | places ${all.map(r => r.place).join(' ')}, middle ${av(r => r.place).toFixed(1)}, won ${all.filter(r => r.place === 1).length} of ${all.length} | winner before/behind them ${av(r => r.gap).toFixed(1)} s` : ''}`); }
