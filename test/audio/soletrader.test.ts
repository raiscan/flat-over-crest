import { expect, test } from 'bun:test';
import { Surface } from '../../src/contracts';
import { FOOT, Footsteps, beds, underfoot, type Step } from '../../src/audio/footsteps';
import { strike } from '../../src/audio/foley';
import { vehicleState } from '../../src/game/pose';
import { partner } from '../../src/shared/soletrader';

test('the five kinds of footfall are different, with four takes each and headroom for the stone', () => {
  const surfaces = [Surface.Tarmac, Surface.Gravel, Surface.Mud, Surface.Water, Surface.Snow];
  expect(surfaces.map(s => underfoot(s, 0))).toEqual(['pat', 'pebbles', 'bog', 'paddle', 'powder']);
  expect(underfoot(Surface.WetTarmac, .8)).toBe('paddle');
  const prints = new Set<number>();
  for (const name of Object.keys(FOOT) as Step[]) for (let take = 0; take < 4; take++) {
    const pcm = strike(name, take);
    const peak = pcm.reduce((loud, x) => Math.max(loud, Math.abs(x)), 0);
    expect(peak).toBeWithin(.15, .92);
    expect(Math.abs(pcm[0] - pcm[pcm.length - 1])).toBeLessThan(.22);
    prints.add(Bun.hash.crc32(pcm));
  }
  expect(prints.size).toBe(4 * Object.keys(FOOT).length);
});

test('each sole sounds as it comes down, including when the runners are out of step', () => {
  const car = vehicleState(), steps: [string, number][] = [];
  car.shed = [1, 0, 1, 0]; car.speed = 2;
  car.wheels[0].surface = Surface.Snow; car.wheels[1].surface = Surface.Gravel;
  const f = new Footsteps((name, t) => steps.push([name, t]), () => {});
  for (let i = 0; i <= 100; i++) { car.shed[1] = i / 100; f.update(car, i / 100, i > 0); }
  expect(steps).toEqual([['powder', .5 - partner(2)], ['pebbles', .5], ['powder', 1 - partner(2)], ['pebbles', 1]]);
  car.shed[1] += 21.6; f.update(car, 1.02, true);
  car.airTime = .01; car.shed[1] += .47; f.update(car, 1.04, true);
  car.airTime = 0; car.shed[1] += .45; f.update(car, 3, false);
  expect(steps.length).toBe(4);
});

test('a patter becomes a whirr and the ground goes quiet over a crest. Hot feet need cooling', () => {
  const car = vehicleState(), sounds: Step[] = [], level = new Map<string, number>();
  const f = new Footsteps(name => sounds.push(name), (i, _, volume) => level.set(beds[i], volume));
  car.shed = [1, 0, 1, 0]; car.speed = 14; f.update(car, 1, false);
  expect(level.get('patter')).toBeGreaterThan(.4); expect(level.get('whirr')).toBe(0);
  car.speed = 31; f.update(car, 1.1, true);
  expect(level.get('whirr')).toBeGreaterThan(.4); expect(level.get('patter')).toBe(0);
  car.airTime = .18; f.update(car, 1.2, true);
  expect([...level.values()].every(x => x === 0)).toBe(true);
  car.airTime = 0; car.shed[3] = -1; car.shed[2] = 0; f.update(car, 1.3, true);
  expect(level.get('heels')).toBeGreaterThan(.5); expect(sounds).toEqual(['pant', 'pant']);
  car.speed = 0; f.update(car, 1.4, true); f.update(car, 1.5, true);
  expect(sounds.filter(x => x === 'cool').length).toBe(1);
});
