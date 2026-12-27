import { expect, test } from 'bun:test';
import { SHED } from '../../src/contracts';
import { engineVoices, makeEngineModel } from '../../src/audio/engine-model';
import { apart, orders } from './orders';

test('two singles fire every other turn, the scooter every turn and the tank three times a turn', () => {
  for (const id of ['potato', 'puddle', 'margherita', 'fishtank'] as const) {
    const beats = orders(id, 3600, 1);
    // Between the firing order and its multiples there is only the variation from one stroke to the next.
    const gap = id === 'fishtank' ? 6 : id === 'margherita' ? 2 : 1;
    expect(Math.max(...beats.filter((_, i) => (i + 1) % gap)), id).toBeLessThan(-17);
    expect(Math.max(...beats.filter((_, i) => i % (2 * gap) === gap - 1)), id).toBeGreaterThan(-6);
  }
});

test('none of the seven share a voice, even at the same revs', () => {
  for (const a of SHED) for (const b of SHED) if (a < b) expect(apart(a, b), a + ' ' + b).toBeGreaterThan(7);
});

test('the Puddle Jumper bangs when the foot comes off but the scooter does not', () => {
  for (const id of ['puddle', 'margherita'] as const) {
    const m = makeEngineModel(24000, engineVoices[id]), pipe = new Float32Array(6000), body = new Float32Array(6000);
    m.render(pipe, body, 6000, 1, 0, 0, false, 1);
    expect(m.bangs.strength).toBe(0);
    m.render(pipe, body, 4500, 0, 0, 0, false, 1);
    expect(m.bangs.strength > .4).toBe(id === 'puddle');
  }
});
