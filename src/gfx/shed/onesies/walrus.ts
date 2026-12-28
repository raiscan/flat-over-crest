import { smoothstep } from '../../../shared/mathx.ts';
import type { Habits } from './habits.ts';
import { glide, touch } from './move.ts';

export const walrus: Habits = {
  before(f) {
    if (f.standing || f.off) return;
    const { phase, ride, land, pig } = f;
    const up = smoothstep(0, .083, phase) * (1 - smoothstep(.205, .427, phase));
    const down = smoothstep(.034, .213, land) * (1 - smoothstep(.61, .935, land));
    const salute = Math.max(up, down);
    if (!ride && !salute) return;
    pig.nod *= 1 - salute;
    const straight = glide(f);
    for (let s = -1; s <= 1; s += 2) touch(f, s, straight, s * .26, -.214, -.064);
    if (salute) {
      touch(f, 1, salute, .187, .671, -.129);
      pig.elbow(1, .47 + .53 * salute, -1 + .53 * salute, .3 - .541 * salute);
    }
  },
};
