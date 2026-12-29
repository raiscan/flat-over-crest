import { expect, test } from 'bun:test';
import { Surface } from '../../src/contracts.ts';
import { FLAT_OUT, VAN } from '../../src/game/passer.ts';
import { smoothSteering } from '../../src/game/input.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { dt, fixture, gas } from '../sim/fixture.ts';
import { desert } from './desert.ts';

/** The Big Nothing (docs/DUST-RUN.md, step 2) */
const { stage, road, at, ground, hit } = await desert('salt-1', 300, 5);

test('nowhere more than ten seconds with nothing to do or to look at', () => {
  const things = [0, road.length, ...stage.notes.map(n => n.s), ...stage.props.filter(p => ['ship', 'passer'].includes(p.type)).map(p => p.s)], { circles } = stage.colliders; // a stone or an island by the way, a bend, a jump, a pole
  for (let i = 0; i < circles.length; i += 5) { if (circles[i + 2]! < 0.1) continue; /* the posts are always there */ let best = 0, near = 1e9; for (let s = 0; s < road.length; s += 5) { const [x, z] = at(s, 0), m = Math.hypot(x - circles[i]!, z - circles[i + 1]!); if (m < near) { near = m; best = s; } } if (near < 160) things.push(best); }
  for (let s = 0; s < road.length; s += 20) for (let d = -100; d <= 100; d += 10) { const [x, z] = at(s, d); if (ground.sample(x, z, hit).surface === Surface.Water) { things.push(s); break; } } // brine
  things.sort((a, b) => a - b); const gaps = things.slice(1).map((s, i) => [things[i]!, s - things[i]!] as const).sort((a, b) => b[1] - a[1]); console.log('longest stretches: ' + gaps.slice(0, 3).map(([s, m]) => `${m.toFixed(0)} m from ${s.toFixed(0)}`).join(', ')); expect(gaps[0]![1]).toBeLessThan(520);
});
test('no help slows somebody who only corrects to and fro on the way straight on', () => {
  const times = (['light', 'medium', 'strong', 'extra'] as const).map(level => {
    const v = createVehicle(stage, ground), c = v.state, seen: number[] = []; v.setAids(LEVELS[level]); v.place(0); let steer = 0, t = 0; // late, and only left, right or nothing
    let from = 0; while (c.s < 4100 && t < 260) { if (c.s < 2900) from = t; // the long straight in the middle
       const i = Math.max(0, Math.round(c.s - road.s0)), j = Math.min(road.count - 1, i + Math.round(Math.max(9, c.speed * 0.95))), [x, y, z, w] = c.quat, psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)), want = Math.atan2(-(road.x[j]! - c.pos[0]), -(road.z[j]! - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * 0.37;
      seen.push(err > 0.06 ? -1 : err < -0.06 ? 1 : 0); steer = smoothSteering(steer, seen[Math.max(0, seen.length - 25)]!, c.speed, 1 / 120); v.step(1 / 120, { steer, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, []); t += 1 / 120; }
    return t - from; }); console.log('to and fro: ' + times.map(t => t.toFixed(1)).join(', ') + ' s'); expect(Math.max(...times)).toBeLessThan(times[0]! * 1.08);
});
test('where the huge van comes past there is room for it beside somebody who keeps to the track', () => {
  const p = stage.props.find(p => p.type === 'passer')!, side = Math.sign(p.d); expect(p).toBeDefined(); const { circles } = stage.colliders; let steepest = 0;
  for (let s = p.s - 280; s < p.s + 1500; s += 2) { const [x, z] = at(s, side * 5.8), [u, w] = at(s + 4, side * 5.8); steepest = Math.max(steepest, Math.abs(ground.height(x, z) - ground.height(u, w)) / 4); for (let i = 0; i < circles.length; i += 5) expect(Math.hypot(circles[i]! - x, circles[i + 1]! - z) - circles[i + 2]!).toBeGreaterThan(VAN.wide + 1); }
  expect(steepest).toBeLessThan(0.12); for (let s = p.s; s < p.s + 1200; s += 10) expect(Math.abs(road.k[Math.round(s - road.s0)]!)).toBeLessThan(1 / 1000);
});

// The longest straight of the road is 1.4 km, too short for all of it: there the computer gets to 70 m/s. With room on the same ground it is the van's equal.
test('what comes past there is no trick: on this ground the Daft gets as quick as the van, by its own engine, and home', () => {
  const flat = fixture(road.surface[0] as 0, undefined, undefined, 9000), w = createVehicle(flat.stage, flat.ground, 'daft'); w.place(0); while (w.state.s < 8000) w.step(dt, gas(), []); expect(w.state.speed).toBeGreaterThanOrEqual(FLAT_OUT);
  const v = createVehicle(stage, ground, 'daft'), bot = createBot(stage, 1, 'daft'), car = v.state; let top = 0; v.place(0);
  for (let t = 0; t < 300 && car.s < road.length; t += dt) { v.step(dt, bot.control(car, dt), []); top = Math.max(top, car.speed); }
  expect(car.s).toBeGreaterThan(road.length - 1); expect(top).toBeGreaterThan(67);
});
