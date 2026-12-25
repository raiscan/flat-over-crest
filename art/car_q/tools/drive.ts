/** How the car drives, in numbers: bun art/car_q/tools/drive.ts [stage ...]   sprint, top speed, coasting, braking, reverse; stage times beside others of its class */
import type { CarId } from '../../../src/contracts.ts';
import { Surface, type SimEvent } from '../../../src/contracts.ts';
import { referenceTime } from '../../../src/sim/index.ts';
import { createGround, generateStage, stageById } from '../../../src/stage/index.ts';
import { dt, fixture, gas } from '../../../test/sim/fixture.ts';
const ids = ['oni', 'twostep', 'trophee', 'baram'] as CarId[], f1 = (x: number) => x.toFixed(1), off = { ...gas(0) };
for (const [name, surface] of [['gravel', Surface.Gravel], ['tarmac', Surface.Tarmac], ['snow', Surface.Snow]] as const) for (const id of ids) {
  const v = fixture(surface).vehicle(id), c = v.state, ev: SimEvent[] = [], at: Record<number, number> = {}; let t = 0, top = 0; for (; t < 28; t += dt) { v.step(dt, gas(1), ev); for (const k of [50, 100, 150]) if (!at[k] && c.speed * 3.6 >= k) at[k] = t; top = Math.max(top, c.speed * 3.6); }
  const w = fixture(surface).vehicle(id), b = w.state; while (b.speed < 25 && w) w.step(dt, gas(1), ev); let u = 0; const s0 = b.s; let low = 0; while (b.speed > 11 && u < 30) { w.step(dt, off, ev); u += dt; low = Math.min(low, b.power ?? 0); }
  const cs = b.s - s0; while (b.speed < 25) w.step(dt, gas(1), ev); const s1 = b.s; let least = 0; while (b.speed > .2) { w.step(dt, { ...off, brake: 1 }, ev); least = Math.min(least, b.power ?? 0); }
  console.log(name.padEnd(8), id.padEnd(8), '0-50', f1(at[50] ?? 0), ' 0-100', f1(at[100] ?? 0), ' 0-150', f1(at[150] ?? 0), ' top', f1(top), ` 90->40 rolling ${f1(u)} s ${f1(cs)} m`, ' 90->0', f1(b.s - s1), 'm', b.power === undefined ? '' : `power ${low.toFixed(2)} rolling, ${least.toFixed(2)} braking, rpm ${Math.round(c.rpm)}`);
}
{ const v = fixture(Surface.Gravel).vehicle('twostep'), c = v.state, ev: SimEvent[] = []; for (let i = 0; i < 240; i++) v.step(dt, { ...off, brake: 1 }, ev); const back = c.speed, gear = c.gear, power = c.power; for (let i = 0; i < 240; i++) v.step(dt, gas(1), ev); console.log('reverse', f1(back * 3.6), 'km/h gear', gear, 'power', power, 'and forwards again', f1(c.speed * 3.6), 'gear', c.gear, 'events', ev.map(e => e.type).join(' ') || 'none'); }

const rows = await Promise.all(process.argv.slice(2).map(async id => { const stage = await generateStage(stageById(id)!), ground = createGround(stage); return [id, ...ids.map(car => [.5, .9].map(s => f1(referenceTime(stage, ground, s, car))).join('/'))]; })); if (rows.length) { console.log('stage   ', ids.join('  ')); for (const r of rows) console.log(r.join('  ')); }
