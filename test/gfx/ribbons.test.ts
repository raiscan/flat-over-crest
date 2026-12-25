import { expect, test } from 'bun:test';
import { Ribbons } from '../../src/gfx/ribbons.ts';
import type { Program } from '../../src/gfx/gl.ts';
import type { SceneFrame, VehicleState } from '../../src/contracts.ts';

/** drives the pulses for so many seconds and tells how often they ran past in a second (minus: backwards) and how bright the ribbons are at rest */
function shine(r: Ribbons, power: number, seconds: number, begun = 0) {
  const said: Record<string, number[]> = {}, p = { f(name: string, ...v: number[]) { said[name] = v; return p; } } as unknown as Program, dt = 1 / 60; let round = 0, was = NaN, rest: number[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    r.update({ power } as VehicleState, { dt, begun: begun ? begun + i * dt : 0 } as SceneFrame); r.bind(p, 3, 1, true, false, false);
    const [c, s, still] = said.uRibbon as [number, number, number], a = Math.atan2(s, c); if (was === was) round += Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a; rest.push(still);
  }
  return { rounds: round / (2 * Math.PI) / seconds, rest };
}

test('the pulses run from nose to tail and faster with the pedal, back while the battery fills, and never flicker', () => {
  const at = (power: number) => { const r = new Ribbons({} as Program, {} as Program); shine(r, power, 3); return shine(r, power, 4).rounds; };
  expect(at(0)).toBeGreaterThan(0.05); expect(at(0.5)).toBeGreaterThan(at(0) + 0.5); expect(at(1)).toBeGreaterThan(at(0.5) + 0.5); expect(at(1)).toBeLessThan(2.6); expect(at(-0.3)).toBeLessThan(-0.3); expect(at(-1)).toBeLessThan(at(-0.3)); expect(at(-1)).toBeGreaterThan(-2.6);
});

test('when a stage begins they flash once, and that dies away', () => {
  const r = new Ribbons({} as Program, {} as Program), still = shine(r, 0, 1).rest.at(-1)!, { rest } = shine(r, 0, 3, 1 / 60); expect(Math.max(...rest)).toBeGreaterThan(still * 2.5); for (let i = 1; i < rest.length; i++) expect(rest[i]!).toBeLessThanOrEqual(rest[i - 1]!); expect(rest.at(-1)!).toBeLessThan(still * 1.01);
  const later = new Ribbons({} as Program, {} as Program); expect(Math.max(...shine(later, 0, 1, 20).rest)).toBeCloseTo(still, 5);      // somebody comes back to a road half driven
});
