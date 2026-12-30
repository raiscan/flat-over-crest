import { expect, test } from 'bun:test';
import { RATE, strike } from '../../src/audio/foley.ts';

test('the bells up the hill come to rest at the join and leave room for the calls', () => {
  const track = strike('cowbells', 0);
  let peak = 0, power = 0;
  for (const sample of track) { power += sample * sample; peak = Math.max(peak, Math.abs(sample)); }
  expect(track.length).toBe(8 * RATE);
  expect(track[0]).toBe(0); expect(Math.abs(track[track.length - 1]!)).toBe(0);
  expect(peak).toBeWithin(.45, .94);
  expect(Math.sqrt(power / track.length)).toBeWithin(.073, .192);
});
