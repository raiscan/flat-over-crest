import { expect, test } from 'bun:test';
import { CO_DRIVERS } from '../../src/contracts';
import { RATE, strike } from '../../src/audio/foley';
import { costume } from '../../src/audio/onesies';

const company = CO_DRIVERS.filter(who => who !== 'rory');
function power(a: Float32Array, from = 0, to = 1) {
  const start = Math.round(from * a.length), end = Math.round(to * a.length);
  let sum = 0;
  for (let i = start; i < end; i++) sum += a[i] ** 2;
  return sum / (end - start);
}

test('the original pig still takes off, lands, falls and flaps to the last sample', () => {
  // The four takes on the board before the other suits arrived.
  const original = {
    fly: [2755878295, 998247186, 799168390, 664318895], grunt: [945134721, 1329552332, 3814807296, 4136494513],
    squeak: [1779134156, 3432279779, 554776704, 4283236346], flap: [2610364229, 437397104, 2279381104, 1584107111],
  };
  for (const action of ['fly', 'grunt', 'squeak', 'flap'] as const)
    expect([0, 1, 2, 3].map(take => Bun.hash.crc32(strike(action, take)))).toEqual(original[action]);
});

test('each animal has its own four takes, with space for the pace notes even when the horn and the jump coincide', () => {
  const seen = new Set<number>();
  for (const who of company) for (const what of ['call', 'fly', 'grunt', 'squeak', 'flap'] as const) {
    for (let i = 0; i < (what === 'flap' ? 1 : 4); i++) {
      const a = costume(who, what, i);
      let peak = 0;
      for (const x of a) peak = Math.max(peak, Math.abs(x));
      expect(peak, who).toBeGreaterThan(.034); expect(peak, who).toBeLessThan(.48);
      expect(Math.abs(a[0])).toBe(0); expect(Math.abs(a[a.length - 1])).toBe(0);
      if (what === 'flap') { expect(a.length).toBe(RATE); continue; }
      const id = Bun.hash.crc32(a); expect(seen.has(id), who).toBe(false); seen.add(id);
      if (what === 'squeak') {
        expect(a.length / RATE).toBeLessThan(1.4);
        expect(power(a, .4, .6), who).toBeLessThan(.25 * Math.min(power(a, .025, .24), power(a, .76, .97)));
      }
    }
  }
});

test('the giraffe hums more quietly than anybody else and the dragon coughs after a pause', () => {
  const hum = power(costume('ravi', 'call', 0));
  for (const who of company) if (who !== 'ravi') expect(power(costume(who, 'call', 0)), who).toBeGreaterThan(3 * hum);
  const call = costume('dai', 'call', 0);
  expect(power(call, .8, .86)).toBeGreaterThan(3 * power(call, .74, .78));
});
