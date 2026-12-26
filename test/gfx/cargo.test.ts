import { describe, expect, test } from 'bun:test';
import { Hit, Surface, type Ground, type SimEvent, type VehicleState } from '../../src/contracts.ts';
import { Cargo } from '../../src/gfx/cargo.ts';
import { vehicleState } from '../../src/game/pose.ts';

const part = (name: string, x: number, y: number, z: number) => ({ name, at: [x, y, z], turn: [0, 0, 0, 1] }), knock = (speed: number): SimEvent => ({ type: 'impact', kind: Hit.Tree, speed, pos: [0, 0, 0], normal: [0, 0, 1] });
const flat = { height: () => 0, sample: (_x: number, _z: number, out: any) => Object.assign(out, { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel, wet: 0, s: 0, d: 0 }) } as unknown as Ground;
const car = (v = 15): VehicleState => Object.assign(vehicleState(), { vel: [0, 0, -v], speed: v }) as VehicleState, on = (c: VehicleState, cargo: Cargo, events: SimEvent[] = [], dt = 1 / 60) => { c.pos[2] += c.vel[2] * dt; cargo.update(c, events, flat, dt); };
const PARCELS = [1, 2, 3, 4].map(i => part(`parcel_${i}`, 0.2 * i, 1.6, 0.3)), TURNIPS = Array.from({ length: 6 }, (_, i) => part(`turnip_${i + 1}`, 0.15 * i, 1, 0.9));

describe('what lies loose on a car', () => {
  test('a car without any has nothing to do', () => { expect(Cargo.of([part('body', 0, 0, 0)])).toBeNull(); });
  test('the parcels come off one by one the more it is knocked about, and all of them are back for the next start', () => {
    const cargo = Cargo.of(PARCELS)!, c = car(), left: number[] = []; for (let i = 0; i < 30; i++) on(c, cargo); expect(cargo.left).toBe(4); expect(cargo.pose('parcel_1')!.at).toEqual([0.2, 1.6, 0.3]);
    for (let n = 0; n < 12; n++) { on(c, cargo, [knock(3)]); for (let i = 0; i < 20; i++) on(c, cargo); left.push(cargo.left); } expect(left[0]).toBe(4); expect(left.at(-1)).toBe(0); for (let i = 1; i < left.length; i++) expect(left[i - 1]! - left[i]!).toBeWithin(0, 2); for (let i = 0; i < 320; i++) on(c, cargo); expect(cargo.pose('parcel_1')).toBeNull();
    cargo.reset(); expect(cargo.left).toBe(4); on(c, cargo); expect(cargo.pose('parcel_1')!.at).toEqual([0.2, 1.6, 0.3]);
  });
  test('one that has come off flies, lies on the road behind the car and is forgotten', () => {
    const cargo = Cargo.of(PARCELS)!, c = car(); on(c, cargo, [knock(5)]); let high = 0, low = 9, behind = 0; for (let i = 0; i < 120; i++) { on(c, cargo); const p = cargo.pose('parcel_1'); if (!p) break; for (const x of [...p.at, ...p.q]) expect(Number.isFinite(x)).toBe(true); expect(Math.hypot(...p.q)).toBeCloseTo(1, 4); high = Math.max(high, p.at[1]); low = Math.min(low, p.at[1]); behind = p.at[2]; }
    expect(high).toBeGreaterThan(1.7); expect(low).toBeWithin(0.1, 0.2); expect(behind).toBeGreaterThan(3); for (let i = 0; i < 400; i++) on(c, cargo); expect(cargo.pose('parcel_1')).toBeNull(); expect(cargo.left).toBe(3);
  });
  test('turnips hop on a rough road, never through the floor and never as high as the moon, and lie still on a smooth one', () => {
    const cargo = Cargo.of(TURNIPS)!, c = car(); let top = 0; for (let i = 0; i < 600; i++) { c.vel[1] = Math.sin(i * 0.9) * 1.1; on(c, cargo); for (const t of TURNIPS) { const h = cargo.pose(t.name)!.at[1] - 1; expect(h).toBeWithin(0, 0.31); top = Math.max(top, h); } } expect(top).toBeGreaterThan(0.03); expect(cargo.left).toBe(6);
    c.vel[1] = 0; for (let i = 0; i < 120; i++) on(c, cargo); for (const t of TURNIPS) expect(cargo.pose(t.name)!.at[1]).toBe(1);
  });
  test('a hard landing sends one overboard now and then, and never all of them at once', () => {
    const cargo = Cargo.of(TURNIPS)!, c = car(); for (let n = 0; n < 9; n++) { const had = cargo.left; on(c, cargo, [{ type: 'land', speed: 7 + n * 0.37, airTime: 0.8 } as unknown as SimEvent]); expect(had - cargo.left).toBeWithin(0, 2); for (let i = 0; i < 40; i++) on(c, cargo); } expect(cargo.left).toBeLessThan(6); expect(cargo.left).toBeGreaterThan(0);
  });
  test('a picture that takes long, or none at all, does no harm', () => { const cargo = Cargo.of([...PARCELS, ...TURNIPS])!, c = car(40); on(c, cargo, [knock(30)], 0); for (const dt of [0.5, 0.001, 1]) on(c, cargo, [knock(9)], dt); for (const p of [...PARCELS, ...TURNIPS]) { const q = cargo.pose(p.name); if (q) for (const x of [...q.at, ...q.q]) expect(Number.isFinite(x)).toBe(true); } });
});
