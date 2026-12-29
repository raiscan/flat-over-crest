/** Gold in The Storm. Drive by what is in sight. The caller also tries the lines planned over the whole stage. */
import type { CarId, Ground, PaceNote, PropPlacement, StageData, VehicleState } from '../src/contracts.ts';
import { arrived, Rescue } from '../src/game/rescue.ts';
import { Calls } from '../src/game/rules.ts';
import { LEVELS } from '../src/shared/help.ts';
import { RIGHT, ROUGH } from '../src/shared/lamps.ts';
import { createVehicle } from '../src/sim/index.ts';
import { MACHINES } from '../src/sim/shed/index.ts';
import type { Tuning } from '../src/sim/tuning.ts';
import { outside } from './quickline.ts';

type Point = { x: number; z: number };
const clamp = (x: number, l: number, h: number) => Math.max(l, Math.min(h, x)), wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const heading = ([x, y, z, w]: VehicleState['quat']) => Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y));

/** Aim so far along the line drawn by the lights. Look no further than the last one. */
function aim(goals: Point[], c: VehicleState, length: number) {
  const [x, , z] = c.pos;
  let px = x, pz = z, last = 0;
  for (const q of goals) {
    const d = Math.hypot(q.x - x, q.z - z);
    if (d >= length && last > 0) { const t = (length - last) / Math.max(0.1, d - last); return Math.atan2(x - px - (q.x - px) * t, z - pz - (q.z - pz) * t); }
    last = d; px = q.x; pz = q.z;
  }
  return last ? Math.atan2(x - px, z - pz) : heading(c.quat);
}

export function threeLamps(stage: StageData, ground: Ground) {
  const { road, notes, joker } = stage, lamps = stage.props.filter(p => p.type === 'lamppost');
  const smooth = lamps.filter(p => !(p.n! & ROUGH)).sort((a, b) => a.s - b.s);
  // The red lamps are numbered along their own branch. Put them in order on the stage, keeping pairs together.
  const red = lamps.filter(p => p.n! & ROUGH).map(p => {
    let best = Infinity, s = 0;
    for (let i = 0; i < joker!.count; i++) { const d = (joker!.x[i] - p.x) ** 2 + (joker!.z[i] - p.z) ** 2; if (d < best) { best = d; s = i + joker!.s0; } }
    return { ...p, s, pair: p.s };
  }).sort((a, b) => a.s - b.s);
  const rough = [...smooth.filter(p => p.s < red[0].s - 10), ...red, ...smooth.filter(p => p.s > red.at(-1)!.s + 10)];
  const see = (c: VehicleState, row: (PropPlacement & { pair?: number })[], heard: Set<PaceNote>) => {
    const [x, , z] = c.pos, psi = heading(c.quat), eye = ground.height(x, z) + 1.35, ahead: (Point & { d: number; pair: number; dir?: number })[] = [];
    // Three stations at most, out to 110 m even when the air thins. A crest can hide a lamp.
    for (const p of row) {
      if (p.s < c.s - 20) continue;
      const pair = p.pair ?? p.s;
      if (p.s > c.s + 150 || ahead.length === 3 && ahead.at(-1)!.pair !== pair) break;
      const dx = p.x - x, dz = p.z - z, distance = Math.hypot(dx, dz);
      if (distance < 3 || distance > 110 || (-dx * Math.sin(psi) - dz * Math.cos(psi)) / distance < 0.72) continue;
      let hidden = false;
      for (let a = 3; a < distance - 1; a += 2) { const t = a / distance; if (ground.height(x + dx * t, z + dz * t) > eye + (p.y + 5.4 - eye) * t) { hidden = true; break; } }
      if (hidden) continue;
      const last = ahead.at(-1);
      if (last?.pair === pair) { last.x = (last.x + p.x) / 2; last.z = (last.z + p.z) / 2; last.d = 0; }
      else ahead.push({ x: p.x, z: p.z, d: p.n! & RIGHT ? 7.7 : -7.7, pair });
    }
    // Halfway between a pair. With just one lamp, guess the middle from the direction of the row.
    const middle = () => ahead.map(p => ({ x: p.x - p.d * Math.cos(p.dir ?? psi), z: p.z + p.d * Math.sin(p.dir ?? psi) }));
    for (let n = 0; n < 2; n++) {
      const q = middle();
      q.forEach((p, i) => { const a = q[i - 1] ?? p, b = q[i + 1] ?? p; if (a !== b) ahead[i].dir = Math.atan2(a.x - b.x, a.z - b.z); });
    }
    const goals = middle();
    if (c.s < 140 || c.s > road.length - 135) { // clear air at either end
      for (let a = 10; a <= 90; a += 20) { const i = Math.round(c.s - road.s0 + a); if (Math.hypot(road.x[i] - x, road.z[i] - z) <= 110) goals.push({ x: road.x[i], z: road.z[i] }); }
      goals.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    }
    const call = notes.find(n => heard.has(n) && n.kind === 'corner' && n.apex >= c.s - 5);
    return { goals, grade: call?.grade ?? 6, gap: call ? Math.round((call.s - c.s) / 10) * 10 : 999 };
  };

  return (id: CarId, fit: Tuning, fork: 'smooth' | 'rough', help: 'off' | 'light', k: number) => {
    const v = createVehicle(stage, ground, id, fit), c = v.state, rescue = new Rescue(), lean = MACHINES[id as keyof typeof MACHINES]?.lean?.(fit);
    const calls = new Calls(notes), heard = new Set<PaceNote>(), history: ReturnType<typeof see>[] = [], dt = 1 / 60;
    // Ten speeds in the turns. Also try braking earlier with firmer steering, then holding a steady speed and steering against a slide.
    const early = k >= 20 && k < 40, steady = k >= 40, far = k >= 60;
    const corner = far ? 28 + 2 * ((k - 60) >> 1) : steady ? 27 + 2 * ((k - 40) >> 1) : early ? 23 + ((k - 20) >> 1) * 12 / 9 : 30 + (k >> 1) / 9 * 8;
    const rest = lean ? lean.lag + 0.8 / lean.pull : 0, preview = (far ? 1.48 : early || steady ? 1.15 : 0.97 + 0.19 * ((k * 7) % 11) / 10) + 0.92 * rest;
    const [gain, slide, yaw] = far ? [5.4, 0.1, 0.18] : steady ? [4.5, -0.45, 0.17] : early ? [4.3, 0.7, 0.18] : [2.55, 0.4, 0.14];
    v.setAids(LEVELS[help]); v.place(0); calls.reset();
    for (let frame = 0; frame < 60 * 420; frame++) {
      calls.update(c.s, c.speed, frame * dt, clips => { for (const clip of clips) { const n = notes.find(n => n.s >= c.s - 0.2 && n.from! <= c.s && n.voice[0] === clip); if (n) heard.add(n); } });
      // Look twenty times a second. A call or a new light takes 0.4 s to reach the hands. Meanwhile one feels the lean and the slide.
      if (frame % 3 === 0) { history.push(see(c, fork === 'rough' ? rough : smooth, heard)); if (history.length > 9) history.shift(); }
      const { goals, grade, gap } = history.length === 9 ? history[0] : { goals: [], grade: 6, gap: 999 };
      const psi = heading(c.quat), course = c.speed > 5 ? Math.atan2(-c.vel[0], -c.vel[2]) : psi, s = Math.max(4, c.speed), target = aim(goals, c, Math.max(18, s * preview)), last = goals.at(-1);
      let goal = steady ? corner : grade >= 6 ? 90 : Math.sqrt((corner - (grade === 4 ? 3 : 0)) ** 2 + 10 * Math.max(0, gap - 0.45 * s));
      if (goals.length < 2) goal = Math.min(goal, 19);
      else { const angle = Math.abs(wrap(Math.atan2(goals[0].x - last!.x, goals[0].z - last!.z) - course)); if (angle > 0.16) goal = Math.min(goal, corner + Math.max(0, (0.29 - angle) * 28)); }
      let steer: number;
      if (lean) { // a bike stays on its present lean for a moment before the next one takes effect
        const [x, y, z, w] = c.quat, tilt = Math.atan2(2 * (x * y + z * w), 1 - 2 * (x * x + z * z)), swing = 9.81 * Math.tan(tilt) / s, most = lean.top(s, 0.86 * fit.tyres.frontGrip);
        const h = Math.min(preview, Math.max(1, last ? Math.hypot(last.x - c.pos[0], last.z - c.pos[2]) / s : 0));
        steer = -2 * s * (wrap(target - course) * h - swing * rest * (h - 0.5 * rest)) / ((h - rest) ** 2 * most);
      } else {
        steer = -gain * (wrap(target - psi) + slide * wrap(psi - course) - c.angVel[1] * yaw);
      }
      const throttle = clamp(0.7 + (goal - c.speed) * 0.42, 0, 1), brake = clamp((c.speed - goal - 1) * 0.22, 0, steady ? 0.22 : 0.66);
      const aero = id === 'kettle' ? frame % 360 === 1 : id === 'puddle' ? throttle > 0.8 : (id === 'sidekick' || id === 'margherita') && c.shed![0] === 1;
      const act = { steer: clamp(steer, -1, 1), throttle, brake, aero, handbrake: 0, shiftDown: false, shiftUp: false }, before = c.s;
      v.step(dt, act, []);
      if (outside(stage, c) || rescue.step(c, act, c.joker && joker || road, ground, dt) !== 'no') return Infinity;
      if (arrived(road, c)) return (frame + 1 - (c.s - road.length) / Math.max(0.001, c.s - before)) * dt;
    }
    return Infinity;
  };
}

/** The same ten corner speeds on each setup, then a steadier hand. Cars can hold higher speeds by looking further along the row. Nothing in the shed can fit parts. */
export function visibleRuns(drive: ReturnType<typeof threeLamps>, id: CarId, setups: Tuning[]) {
  const runs = [], count = MACHINES[id as keyof typeof MACHINES]?.lean ? 50 : 80;
  for (const help of ['off', 'light'] as const) for (const fork of ['smooth', 'rough'] as const) for (let k = 0; k < count; k++) {
    if (setups.length === 1 && k >= 20 && k % 2) continue; // only the first ten vary the steering between setups
    const fit = k % 2 || setups.length === 1 ? 0 : 1;
    runs.push({ help, fork, k, fit, time: drive(id, setups[fit], fork, help, k) });
  }
  return runs;
}

/** Whoever cannot see beyond three lamps must get within 3 % with or without help. Round that lower bound up to a whole thousandth. */
export function stormTarget(planned: number, runs: ReturnType<typeof visibleRuns>) {
  const best = (help: 'off' | 'light') => Math.min(...runs.filter(r => r.help === help).map(r => r.time));
  const off = best('off'), light = best('light'), time = Math.min(planned, off, light), floor = Math.max(off, light) / 1.03;
  return { time, off, light, floor };
}
