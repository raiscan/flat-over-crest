import { offset } from '../crew.ts';
import { attach, type Habits } from './habits.ts';
import { touch } from './move.ts';

export const dragon: Habits = {
  before(f) {
    if (!f.ride) return;
    for (let s = -1; s <= 1; s += 2) {
      touch(f, s, f.ride, -.128 * s, .25 + .065 * s, -.236);
      f.pig.elbow(s, .82 * s, -.77, -.35);
    }
  },
  after({ parts, chest, book, spread, ride, k, phase, parked }) {
    if (parked) return;
    const buzz = spread * Math.sin((k ? k * 1.4 : phase) * 79);
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1;
      attach(parts[i], chest, .158 * s, .355, .088, -s * (.22 + .52 * spread + buzz * .793), 0, s * .173 * buzz);
    }
    // The notebook swings out in front of the folded arms.
    if (ride) offset(book.at, book.at, chest.q, 0, -.018 * ride, -.119 * ride);
  },
};
