/** The five trucks in fancy dress: whose twins they are, that their tricks push nothing, and what brings them. */
import { expect, test } from 'bun:test';
import { CAR_SPEC, GARAGE, SHED, Surface, TRUCKS, type CarId, type SimEvent, type SurfaceId } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Purse } from '../../src/game/purse.ts';
import { Shed } from '../../src/game/shed.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';
import { AGAIN, LEEKS, TWIN, type Dressed } from '../../src/shared/dressed.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { BACKWARDS, FIELD, FLAT, TRICK, forFun, inShed } from '../../src/shared/shed.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { STAGES } from '../../src/stage/index.ts';
import { dt, fixture, gas } from '../sim/fixture.ts';

const DRESSED = Object.keys(TWIN) as Dressed[], store = () => { const kept = new Map<string, string>(); return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }; };

test('every truck of the garage has one brother in the shed, and that one is there for fun', () => {
  expect(Object.values(TWIN).toSorted()).toEqual([...TRUCKS].toSorted());
  for (const id of DRESSED) { expect(inShed(id)).toBe(true); expect(forFun(id)).toBe(true); const { wheelbase, track, radius, tyre, limit, maker } = CAR_SPEC[id]; expect(CAR_SPEC[TWIN[id]]).toMatchObject({ wheelbase, track, radius, tyre, limit, maker }); expect(CAR_SPEC[id].name).not.toBe(CAR_SPEC[TWIN[id]].name); }
});

test('the Dafter has left its twin behind: lighter, 60 mph in under four seconds, 100 in under nine; with full help nobody throws it over', () => {
  const t = tuningFor('dafter'), twin = tuningFor('daft'); expect(t.chassis.mass).toBe(9000); expect(t.chassis.mass).toBeLessThan(twin.chassis.mass);
  const f = fixture(Surface.Tarmac, undefined, undefined, 3000), v = createVehicle(f.stage, f.ground, 'dafter'), c = v.state; let time = 0, sixty = 0, hundred = 0; v.place(0); while (c.speed * 2.23694 < 100 && time < 20) { v.step(dt, gas(), []); time += dt; if (c.speed * 2.23694 < 60) sixty = time; hundred = time; } expect(sixty).toBeWithin(3.4, 4); expect(hundred).toBeWithin(7.5, 9);
  for (const kmh of [60, 120, 200, 275]) { const g = fixture(Surface.Tarmac), w = createVehicle(g.stage, g.ground, 'dafter'); w.setAids(LEVELS.full); w.place(0, 0, true, kmh / 3.6); for (let i = 0; i < 420; i++) { w.step(dt, gas(1, i < 10 ? 0 : i < 90 ? 1 : i < 200 ? -1 : 0), []); const q = w.state.quat; expect(Math.abs(2 * (q[0] * q[1] + q[3] * q[2]))).toBeLessThan(0.7); } }
});

for (const id of DRESSED.filter(id => id !== 'dafter')) test(`the ${CAR_SPEC[id].name} drives like the ${CAR_SPEC[TWIN[id]].name} to the last digit, trick or no trick`, () => {
  const { drive, chassis } = tuningFor(id), twin = tuningFor(TWIN[id]); expect(drive).toEqual(twin.drive); expect({ ...chassis, roof: 0, roofWidth: 0, roofLength: 0 }).toEqual({ ...twin.chassis, roof: 0, roofWidth: 0, roofLength: 0 }); // only the shape of what may hit the ground is its own
  const f = fixture(Surface.Gravel), a = createVehicle(f.stage, f.ground, id), b = createVehicle(f.stage, f.ground, TWIN[id]), events: SimEvent[] = []; a.place(0, 0, true, 14); b.place(0, 0, true, 14);
  for (let i = 0; i < 700; i++) { const hands = gas(i % 200 < 150 ? 1 : 0, Math.sin(i / 40)); a.step(dt, { ...hands, aero: i % 90 < 8 }, events); b.step(dt, hands, []); if (i % 25 === 0) { expect([...a.state.pos, ...a.state.quat, ...a.state.vel, a.state.rpm]).toEqual([...b.state.pos, ...b.state.quat, ...b.state.vel, b.state.rpm]); } }
  const tricks = events.filter(e => e.type === 'trick' && e.what === TRICK[id].event); expect(tricks.length).toBeWithin(2, 4); // it needs four seconds to get its breath back
});

test('they stand in the shed under their sheets, not in the garage; a small deed on the road brings each of them, once', () => {
  const s = store(), shed = new Shed(() => s), p = new Purse(STAGES, () => null, () => s, undefined, undefined, shed), car = vehicleState(), on = (surface: SurfaceId, gear = 3) => { car.gear = gear; for (const w of car.wheels) { w.contact = true; w.surface = surface; } }, step = (speed: number, seconds: number) => { let got: string[] = []; for (let t = 0; t < seconds; t += dt) { const id = shed.drove(car, speed, dt); if (id) got.push(id); } return got; };
  for (const id of DRESSED) { expect(SHED).toContain(id); expect(GARAGE as readonly CarId[]).not.toContain(id); expect(p.owns(`car:${id}`)).toBe(false); expect(p.owns(`car:${TWIN[id]}`)).toBe(false); }
  on(Surface.Gravel); expect(step(FLAT - 1, 30)).toEqual([]); expect(step(FLAT + 1, 1)).toEqual(['dafter']); expect(step(FLAT + 1, 1)).toEqual([]);
  on(Surface.Gravel, -1); expect(step(5, BACKWARDS / 5 - 1)).toEqual([]); shed.begin(); /* a new run */ expect(step(5, BACKWARDS / 5 - 1)).toEqual([]); expect(step(5, 2)).toEqual(['centopiedi']);
  on(Surface.Grass); car.wheels[0]!.surface = Surface.Gravel; expect(step(9, FIELD + 5)).toEqual([]); on(Surface.Grass); expect(step(1, FIELD + 5)).toEqual([]); /* standing about is no drive */ expect(step(9, FIELD + 1)).toEqual(['marketday']);
  expect(shed.deed('slow')).toBe('greatgrandad'); expect(shed.deed('supper')).toBe('soupkitchen'); for (const q of [shed, new Shed(() => s)]) for (const id of DRESSED) expect(q.has(id)).toBe(true); for (const id of DRESSED) expect(p.owns(`car:${TWIN[id]}`)).toBe(false); // never the one in the garage
});

test('what one sees of the tricks: six bunches of leeks go up and come down, a peak nods once, a ripple goes from head to tail, pans swing until they hang still', () => {
  const m = (id: Dressed, t: number, parked = false): ((name: string, at?: [number, number, number]) => { q: number[]; at: number[] } | null | undefined) => { const act = actOf(id)!, car = vehicleState(); car.shed = [t / AGAIN, t, 20, 1]; act.update({ car, dt: .016, events: [], push: [0, 0, 0], time: 0, inside: false, parked } as Moment); return (name, at = [0, 2, 0]) => { const p = act.pose(name, [0, 0, 0, 1], at); return p && { q: [...p.q], at: [...p.at] }; }; };
  for (let i = 0; i < LEEKS; i++) { const leek = `leek_${i}`; expect(m('marketday', 0)(leek)).toBeNull(); expect(m('marketday', .7, true)(leek)).toBeNull(); const p = m('marketday', .7)(leek)!; expect(Math.sign(p.at[0]!)).toBe(i & 1 ? 1 : -1); expect(p.at[1]).toBeGreaterThan(2); expect(m('marketday', 2.2)(leek)).toBeNull(); }
  expect(m('greatgrandad', 0)('wobble_peak')).toBeUndefined(); expect(m('greatgrandad', .47)('wobble_peak')!.q[0]).toBeGreaterThan(.25); expect(m('greatgrandad', 1.2)('wobble_peak')).toBeUndefined();
  const up = (t: number) => [1, 2, 3, 4, 5, 6].map(i => (m('centopiedi', t)(`strapped_segment_${i}`)?.at[1] ?? 2) - 2), first = up(.32), last = up(.87); expect(first.indexOf(Math.max(...first))).toBeLessThan(2); expect(last.indexOf(Math.max(...last))).toBeGreaterThan(3);
  const swing = (t: number) => Math.abs(m('soupkitchen', t)('wobble_pan_1')!.q[0]!), most = (a: number) => Math.max(...Array.from({ length: 30 }, (_, i) => swing(a + i * .02))); expect(most(.1)).toBeGreaterThan(.15); expect(most(3.3)).toBeLessThan(.02); expect(m('soupkitchen', 0)('wobble_pan_1')).toBeUndefined();
  for (const id of DRESSED) expect(m(id, 1)('wheel_FL')).toBeUndefined();
});
