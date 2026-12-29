import { expect, test } from 'bun:test';
import { Surface, type SimEvent } from '../../src/contracts';
import { Rescue } from '../../src/game/rescue';
import { LEVELS } from '../../src/shared/help';
import { fixture, gas } from '../sim/fixture';

const dt = 1 / 120, wait = gas(0), left = gas(0, 0, 1), right = gas();

for (const [surface, grade] of [[Surface.Tarmac, .2], [Surface.Tarmac, .25], [Surface.Tarmac, .35], [Surface.Gravel, .2], [Surface.Dirt, .2]] as const) for (const help of ['full', 'off'] as const) {
  test(`a push bike starts uphill at ${grade * 100}% on surface ${surface} with help ${help} after the lights and after a rescue`, () => {
    const hill = fixture(surface, s => s * grade);
    const bike = hill.vehicle('secondwind'), c = bike.state, rescue = new Rescue(), events: SimEvent[] = [];
    bike.setAids(LEVELS[help]);
    for (const start of [0, 80]) {
      bike.place(start, 0, !start); rescue.clear();
      if (!start) { bike.setHeld(true); bike.step(.6, right, events); bike.setHeld(false); }
      let worst = start, resets = 0;
      for (let n = -360; n < 600; n++) {
        const hands = n < 0 ? wait : help === 'full' || n % 144 >= 72 ? right : left;
        bike.step(dt, hands, events); worst = Math.min(worst, c.s);
        if (rescue.step(c, hands, hill.stage.road, hill.ground, dt, false, true) !== 'no') resets++;
        if (n === -1) expect(c.shed).toEqual([0, 0, 0, 0]);
      }
      expect(resets).toBe(0); expect(worst).toBeGreaterThan(start - .06);
      expect(c.s).toBeGreaterThan(start + (grade > .3 ? 3 : 5)); expect(c.speed).toBeGreaterThan(1);
    }
  });
}

test('a boot cannot hold on steep ice and cannot take the place of the brake or the horn', () => {
  for (const [surface, input] of [[Surface.Ice, wait], [Surface.Tarmac, { ...wait, aero: true }], [Surface.Tarmac, gas(0, 0, 0, .01)]] as const) {
    const bike = fixture(surface, s => s * .25).vehicle('secondwind');
    bike.step(1, input, []); expect(bike.state.s).toBeLessThan(-.3);
  }
});

test('give a rider just put down time to start, and leave a slow climber alone until really stuck', () => {
  const hill = fixture(Surface.Tarmac, s => s * .25), c = hill.vehicle('secondwind').state, rescue = new Rescue();
  for (const bike of [false, true]) {
    rescue.clear();
    let result = 'no';
    const tick = () => rescue.step(c, right, hill.stage.road, hill.ground, dt, false, bike);
    for (let i = 0; i < 380; i++) result = tick();
    expect(result).toBe(bike ? 'no' : 'road');
    if (bike) {
      for (let i = 0; i < 1200; i++) { c.s += dt * .25; c.pos[2] -= dt * .25; expect(tick()).toBe('no'); }
      for (let i = 0; i < 450; i++) result = tick();
      expect(result).toBe('road');
    }
  }
});
