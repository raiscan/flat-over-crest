/** The same two races as in duel.test.ts, over a line that is late, uneven and loses something */
import { test } from 'bun:test';
import { wholeRace } from './player.ts';

test('two players race over a bad line', () => wholeRace('30 ms, a jitter and some loss between the two', 22, 16, 0.15, 1.3), 60_000);
