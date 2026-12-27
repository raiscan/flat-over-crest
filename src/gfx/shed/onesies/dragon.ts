import { offset } from '../crew.ts';
import { attach, type Habits } from './habits.ts';
import { glide, touch } from './move.ts';

export const dragon: Habits = {
  before(f) {
    const fold = glide(f);
    if (!fold || f.standing) return;
    for (let s = -1; s <= 1; s += 2) {
      touch(f, s, fold, -.128 * s, .25 + .065 * s, -.236);
      f.pig.elbow(s, (.47 + .35 * fold) * s, -1 + .23 * fold, .3 - .65 * fold);
    }
  },
  after(f) {
    if (f.parked) return;
    const { parts, chest, book, k, phase } = f, fold = glide(f), spread = Math.max(fold, f.spread);
    const buzz = spread * Math.sin((k ? k * 1.4 : phase) * 79);
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1;
      attach(parts[i], chest, .158 * s, .355, .088, -s * (.22 + .52 * spread + buzz * .793), 0, s * .173 * buzz);
    }
    // The notebook swings out in front of the folded arms.
    if (fold) offset(book.at, book.at, chest.q, 0, -.018 * fold, -.119 * fold);
  },
};
