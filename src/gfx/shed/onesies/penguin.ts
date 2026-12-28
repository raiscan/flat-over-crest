import { glide } from './air.ts';
import type { Habits } from './habits.ts';

export const penguin: Habits = {
  toeRoom: .023,
  before(f) {
    // Chin up, flippers swept back. Even at full stretch they only open halfway.
    glide(f, 1.534, .475, -.142, .147, -.929);
  },
};
