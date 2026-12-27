import { attach, type Habits } from './habits.ts';

export const dragon: Habits = {
  after({ parts, chest, spread, phase }) {
    const buzz = spread * Math.sin(phase * 79);
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1;
      attach(parts[i], chest, .158 * s, .355, .088, -s * (.22 + buzz * .92), 0, s * .17 * buzz);
    }
  },
};
