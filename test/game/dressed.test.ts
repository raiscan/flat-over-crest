/** The five trucks in fancy dress: whose twins they are, that their tricks push nothing, and that they come with them. */
import { expect, test } from 'bun:test';
import { CAR_SPEC, GARAGE, SHED, Surface, TRUCKS, type CarId, type SimEvent } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Purse } from '../../src/game/purse.ts';
import { Records } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';
import { AGAIN, LEEKS, TWIN, type Dressed } from '../../src/shared/dressed.ts';
import { WON } from '../../src/shared/prizes.ts';
import { TRICK, forFun, inShed } from '../../src/shared/shed.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { STAGES } from '../../src/stage/index.ts';
import { dt, fixture, gas } from '../sim/fixture.ts';

const DRESSED = Object.keys(TWIN) as Dressed[], store = () => { const kept = new Map<string, string>(); return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }; };

test('every truck of the garage has one brother in the shed, and that one is there for fun', () => {
  expect(Object.values(TWIN).toSorted()).toEqual([...TRUCKS].toSorted());
  for (const id of DRESSED) { expect(inShed(id)).toBe(true); expect(forFun(id)).toBe(true); const { wheelbase, track, radius, tyre, limit, maker } = CAR_SPEC[id]; expect(CAR_SPEC[TWIN[id]]).toMatchObject({ wheelbase, track, radius, tyre, limit, maker }); expect(CAR_SPEC[id].name).not.toBe(CAR_SPEC[TWIN[id]].name); }
});

for (const id of DRESSED) test(`the ${CAR_SPEC[id].name} drives like the ${CAR_SPEC[TWIN[id]].name} to the last digit, trick or no trick`, () => {
  const { drive, chassis } = tuningFor(id), twin = tuningFor(TWIN[id]); expect(drive).toEqual(twin.drive); expect({ ...chassis, roof: 0, roofWidth: 0, roofLength: 0 }).toEqual({ ...twin.chassis, roof: 0, roofWidth: 0, roofLength: 0 }); // only the shape of what may hit the ground is its own
  const f = fixture(Surface.Gravel), a = createVehicle(f.stage, f.ground, id), b = createVehicle(f.stage, f.ground, TWIN[id]), events: SimEvent[] = []; a.place(0, 0, true, 14); b.place(0, 0, true, 14);
  for (let i = 0; i < 700; i++) { const hands = gas(i % 200 < 150 ? 1 : 0, Math.sin(i / 40)); a.step(dt, { ...hands, aero: i % 90 < 8 }, events); b.step(dt, hands, []); if (i % 25 === 0) { expect([...a.state.pos, ...a.state.quat, ...a.state.vel, a.state.rpm]).toEqual([...b.state.pos, ...b.state.quat, ...b.state.vel, b.state.rpm]); } }
  const tricks = events.filter(e => e.type === 'trick' && e.what === TRICK[id].event); expect(tricks.length).toBeWithin(2, 4); // it needs four seconds to get its breath back
});

test('they stand in the shed under their sheets, not in the garage, and are neither for sale nor lent', () => {
  const s = store(), shed = new Shed(() => s), p = new Purse(STAGES, () => 'gold', () => s, undefined, undefined, shed); p.earn(1e6);
  for (const id of DRESSED) { const it = `car:${id}` as const; expect(SHED).toContain(id); expect(GARAGE as readonly CarId[]).not.toContain(id); expect(WON.has(it)).toBe(true); expect(p.buy(it)).toBe(false); expect(p.has(it)).toBe(false); }
  const now = new Records(() => store() as unknown as Storage).settings(); for (const id of DRESSED) expect(now.cars[id].paint).toEqual(CAR_SPEC[id].works); p.borrow(now); for (const id of DRESSED) expect(p.has(`car:${id}`)).toBe(false); p.handBack(now, true);
  expect(shed.open('all')).toBe(true); for (const id of DRESSED) { expect(p.owns(`car:${id}`)).toBe(true); expect(p.owns(`car:${TWIN[id]}`)).toBe(false); } // the button for everybody who cannot wait opens the shed, never the garage
});

test('what one sees of the tricks: six bunches of leeks go up and come down, a peak nods once, a ripple goes from head to tail, pans swing until they hang still', () => {
  const m = (id: Dressed, t: number, parked = false): ((name: string, at?: [number, number, number]) => { q: number[]; at: number[] } | null | undefined) => { const act = actOf(id)!, car = vehicleState(); car.shed = [t / AGAIN, t, 20, 1]; act.update({ car, dt: .016, events: [], push: [0, 0, 0], time: 0, inside: false, parked } as Moment); return (name, at = [0, 2, 0]) => { const p = act.pose(name, [0, 0, 0, 1], at); return p && { q: [...p.q], at: [...p.at] }; }; };
  for (let i = 0; i < LEEKS; i++) { const leek = `leek_${i}`; expect(m('marketday', 0)(leek)).toBeNull(); expect(m('marketday', .7, true)(leek)).toBeNull(); const p = m('marketday', .7)(leek)!; expect(Math.sign(p.at[0]!)).toBe(i & 1 ? 1 : -1); expect(p.at[1]).toBeGreaterThan(2); expect(m('marketday', 2.2)(leek)).toBeNull(); }
  expect(m('greatgrandad', 0)('wobble_peak')).toBeUndefined(); expect(m('greatgrandad', .47)('wobble_peak')!.q[0]).toBeGreaterThan(.25); expect(m('greatgrandad', 1.2)('wobble_peak')).toBeUndefined();
  const up = (t: number) => [1, 2, 3, 4, 5, 6].map(i => (m('centopiedi', t)(`strapped_segment_${i}`)?.at[1] ?? 2) - 2), first = up(.32), last = up(.87); expect(first.indexOf(Math.max(...first))).toBeLessThan(2); expect(last.indexOf(Math.max(...last))).toBeGreaterThan(3);
  const swing = (t: number) => Math.abs(m('soupkitchen', t)('wobble_pan_1')!.q[0]!), most = (a: number) => Math.max(...Array.from({ length: 30 }, (_, i) => swing(a + i * .02))); expect(most(.1)).toBeGreaterThan(.15); expect(most(3.3)).toBeLessThan(.02); expect(m('soupkitchen', 0)('wobble_pan_1')).toBeUndefined();
  for (const id of DRESSED) expect(m(id, 1)('wheel_FL')).toBeUndefined();
});

test('whoever gets a truck for the garage finds its brother in the shed, and only that one; nothing more is written down', () => {
  const kept = new Map<string, string>(), store = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } });
  const make = () => new Purse(STAGES, () => null, store, undefined, undefined, new Shed(store)), p = make(), theirs = (q: Purse) => DRESSED.filter(id => q.owns(`car:${id}`)); expect(theirs(p)).toEqual([]);
  p.give('leek'); for (const q of [p, make()]) expect(theirs(q)).toEqual(['marketday']); expect(kept.has('foc.v1.shed')).toBe(false); p.give('daft'); expect(theirs(make()).sort()).toEqual(['dafter', 'marketday']);
});
