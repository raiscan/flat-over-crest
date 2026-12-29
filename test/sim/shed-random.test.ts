import { expect, test } from 'bun:test';
import { AIDS, CAR_SPEC, SHED, Surface, type Aids, type SimEvent } from '../../src/contracts';
import { Rng } from '../../src/shared/rng';
import { tuningFor } from '../../src/sim/tuning';
import { fixture, gas } from './fixture';

// The same as every car goes through (vehicle.test.ts), with a thumb on the button for the trick as well.
for (const id of SHED) test(`${id}: 4,000 seconds of a child hitting everything at once stay finite, on the ground and within bounds`, () => {
  const rng = new Rng(78211), events: SimEvent[] = [];
  const f = fixture(Surface.Gravel, (s, d) => 1.3 * Math.sin(s * .09) + .5 * Math.cos(.21 * d) + .018 * Math.sin(1.5 * s));
  const v = f.vehicle(id), c = v.state, { droop, bump } = tuningFor(id).chassis;
  let u = gas(), high = 0, turn = 0, fast = 0, deep = 0;
  for (let i = 0; i < 40000; i++) {
    if (i % 500 === 0) { v.setAids(rng.chance(.2) ? null : Object.fromEntries(AIDS.map(a => [a, rng.pick([0, 1, 2, 3, 4])])) as Aids); v.place(rng.range(0, 100)); }
    if (rng.chance(.16)) u = { ...gas(rng.next(), rng.range(-1, 1), rng.chance(.22) ? rng.next() : 0, rng.chance(.09) ? 1 : 0), aero: rng.chance(.4) };
    events.length = 0; v.step(.1, u, events);
    const y = f.ground.height(c.pos[0], c.pos[2]), norm = Math.hypot(...c.quat);
    if (!(Math.abs(norm - 1) < 1e-6 && (id === 'soletrader' ? c.rpm === 0 : c.rpm > 0 || CAR_SPEC[id].electric && c.rpm === 0) && c.rpm <= CAR_SPEC[id].limit && c.shed!.every(Number.isFinite))) throw Error('Invalid motion at frame ' + i + ' ' + JSON.stringify(c));
    high = Math.max(high, c.pos[1] - y); deep = Math.min(deep, c.pos[1] - y); turn = Math.max(turn, Math.hypot(...c.angVel)); fast = Math.max(fast, Math.hypot(...c.vel));
    for (const w of c.wheels) if (!(w.load >= 0 && w.travel > -droop - 1e-9 && w.travel < bump + 1e-9 && Number.isFinite(w.spin + w.slipLong + w.slipLat))) throw Error('Invalid wheel at frame ' + i);
  }
  // As deep as its springs go, and a hand's breadth. A flying start over this crest adds the grade's
  // upward speed to the hop, then the ground drops 2.6 m under the board while the wings are out.
  expect(deep).toBeGreaterThan(-bump - .12); expect(high).toBeLessThan(id === 'piggyback' ? 9 : 5); expect(turn).toBeLessThan(10); expect(fast).toBeLessThan(70);
}, 60000);
