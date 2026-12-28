import { expect, test } from 'bun:test';
import { Passer, VAN } from '../../src/game/passer.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { testStage } from '../../src/game/teststage.ts';
import type { Ground, RoadData } from '../../src/contracts.ts';
import { createVehicle } from '../../src/sim/index.ts';

/** Somebody huge comes past: horn first, then the shadow, then the dust */
const count = 6000, f = () => new Float32Array(count), road: RoadData = { ...testStage().road, count, s0: 0, length: 5800, x: f(), y: f(), z: Float32Array.from({ length: count }, (_, i) => -i), psi: f(), k: f(), grade: f(), bank: f(), halfL: f().fill(3.6), halfR: f().fill(3.6), surface: new Uint8Array(count).fill(3), wide: [f().fill(160), f().fill(160)] };
const ground = { height: () => 0 } as unknown as Ground, DT = 1 / 120;
/** a car whose speed and place beside the track somebody says; how near the two come to each other side by side, and what happened when */
function meet(speed: (t: number) => number, d: (t: number) => number, side = 1) {
  const van = new Passer(road, ground, 300, side), me = vehicleState(), out = { least: Infinity, horn: NaN, beside: NaN, ahead: NaN, front: Infinity }; let s = 0;
  for (let t = 0; t < 70 && s < 5700; t += DT) {
    s += speed(t) * DT; me.speed = speed(t); me.s = s; me.d = d(t); me.pos[0] = me.d; me.pos[2] = -s; van.step(DT, me, t); const it = van.show(me); if (!it) continue; const along = it.car.s - s, apart = Math.abs(it.car.d - me.d) - VAN.wide - 0.9;
    if (it.horn && !(out.horn < 1e9)) out.horn = along; if (Math.abs(along) < VAN.long + 2.2) { out.least = Math.min(out.least, apart); out.beside ||= t; } if (along > 0 && !(out.ahead < 1e9)) out.ahead = t; if (along > VAN.long + 2.2 && apart < 0) out.front = Math.min(out.front, along);
  } return out;
}
test('whoever drives straight on is not touched, at any speed and on either side, and hears it long before', () => {
  for (const v of [20, 35, 45, 53, 60]) for (const side of [1, -1]) { const m = meet(() => v, () => 0, side); expect(m.least).toBeGreaterThan(2.4); expect(m.least).toBeLessThan(4.2); expect(m.horn).toBeLessThan(-110); expect(m.ahead).toBeGreaterThan(0); expect(m.front).toBe(Infinity); }
});
test('it keeps its distance from somebody who weaves, and does not cut in', () => {
  for (const [wide, every] of [[3, 3], [12, 9], [30, 16]] as const) for (const side of [1, -1]) { const m = meet(() => 45, t => wide * Math.sin(2 * Math.PI * t / every), side); expect(m.least).toBeGreaterThan(0.5); expect(m.front).toBeGreaterThan(40); }
});
test('it does not wait for somebody who brakes, and does not come for a truck', () => {
  const m = meet(t => t < 14 ? 45 : Math.max(0, 45 - (t - 14) * 8), () => 0); expect(m.ahead).toBeLessThan(26); expect(m.least).toBeGreaterThan(2.4); expect(Passer.comesFor('vesper')).toBe(true);
});
test('it is solid: whoever drives into its side feels it, and is not run over', () => {
  const st = testStage(), car = createVehicle(st, { height: () => 0, sample: (x: number, z: number, o: any) => Object.assign(o, { y: 0, nx: 0, ny: 1, nz: 0, surface: 3, wet: 0, s: -z, d: x }) } as Ground), van = vehicleState(), events: any[] = []; car.place(0, 0, true, 30); const c = car.state;
  van.pos[0] = c.pos[0] + 2.2; van.pos[1] = c.pos[1]; van.pos[2] = c.pos[2]; van.quat = [...c.quat]; van.vel = [...c.vel]; car.meet(van, 'vesper', 0, 0, VAN.mass, { end: VAN.long - VAN.wide, radius: VAN.wide }); const x = c.pos[0]; for (let i = 0; i < 12; i++) car.step(DT, { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, events); expect(c.pos[0]).toBeLessThan(x);
});
