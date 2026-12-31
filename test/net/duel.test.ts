/** Two whole races between two players over a good line. Over a bad one: duel-far.test.ts; what goes wrong: duel-ends.test.ts */
import { test } from 'bun:test';
import { wholeRace } from './player.ts';

test('two players race over a good line', () => wholeRace('a good line', 0, 0, 0.06, 0.8), 60_000);
