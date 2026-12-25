import { expect, test } from 'bun:test';
import { CARS } from '../../src/contracts';
import { createVehicle } from '../../src/sim';
import { createGround, generateStage, STAGES } from '../../src/stage';
import { gas } from './fixture';

// Beside a loop the nearest road can be the last bend before the finish. A car that
// leaves the road there must not be sent to it, nor be put back further on.
for (const id of ['terra-1', 'col-2', 'glen-2']) test(`${id}: a car keeps its place on the road wherever it leaves it`, async () => {
  const stage = await generateStage(STAGES.find(s => s.id === id)!), ground = createGround(stage), road = stage.road;
  let seed = 11, off = 0; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, dt = 1 / 60;
  for (let n = 0; n < 90; n++) {
    const v = createVehicle(stage, ground, CARS[n % CARS.length]), c = v.state, from = 20 + random() * (road.length - 420), straight = random() * 4, stick = random() * 2 - 1; v.place(from);
    let driven = 0;
    for (let i = 0; i < 60 * 14; i++) {
      const s = c.s, at = Math.round(s - road.s0), on = c.d > -road.halfL[at] && c.d < road.halfR[at]; v.step(dt, gas(1, i * dt < straight ? 0 : stick * 0.6), []); driven += Math.hypot(c.vel[0], c.vel[2]) * dt; if (!on) off++;
      const now = Math.round(c.s - road.s0), away = Math.hypot(c.pos[0] - road.x[now], c.pos[2] - road.z[now]);
      if (c.s === 0 && c.d === 100) { // out here the ground no longer knows the road; the game puts the car back where it last had its wheels on it
        let near = Infinity; for (let k = 0; k < road.count; k++) near = Math.min(near, Math.hypot(c.pos[0] - road.x[k], c.pos[2] - road.z[k])); expect(near).toBeGreaterThan(80); break;
      }
      if (Math.abs(c.s - s) > 61 || c.s - from > 3 * driven + 61 || (now > 0 && now < road.count - 1 && Math.abs(Math.abs(c.d) - away) > 3) || !Number.isFinite(c.s + c.d)) throw new Error(`drive ${n} from ${from.toFixed(0)}: ${s.toFixed(1)} -> ${c.s.toFixed(1)} m, ${c.d.toFixed(1)} m beside the road (really ${away.toFixed(1)}) after ${driven.toFixed(0)} m`);
    }
  }
  expect(off).toBeGreaterThan(20000); // they did leave it
}, 60000);

test('between two stretches of road the ground answers with one or the other', async () => {
  const stage = await generateStage(STAGES.find(s => s.id === 'terra-1')!), ground = createGround(stage), road = stage.road, hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 } as Parameters<typeof ground.sample>[2];
  for (let i = 200; i < road.count - 200; i += 7) for (let d = -60; d <= 60; d += 1.7) {
    const x = road.x[i] + d * Math.cos(road.psi[i]), z = road.z[i] - d * Math.sin(road.psi[i]); ground.sample(x, z, hit);
    const at = Math.max(0, Math.min(road.count - 1, Math.round(hit.s - road.s0))), away = Math.hypot(x - road.x[at], z - road.z[at]);
    if (Math.abs(Math.abs(hit.d) - away) > 6) throw new Error(`${d.toFixed(1)} m beside ${i + road.s0}: the ground says ${hit.d.toFixed(1)} m beside ${hit.s.toFixed(0)}, but that is ${away.toFixed(1)} m away`);
  }
}, 60000);
